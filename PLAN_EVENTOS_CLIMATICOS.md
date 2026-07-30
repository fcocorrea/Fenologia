# Plan — De monitoreo de temperatura a informe de eventos climáticos

> **Objetivo**: que el informe responda **¿qué pasó, dónde pasó y qué cultivo afectó?**
> **Alcance**: evolución del stack actual (Node/TS, Express, React, sin base de datos). No es un rediseño.
> **Estado**: propuesta, no congelada. Fases 0–3 son la ruta crítica.

### Decisiones tomadas

| Decisión | Valor | Impacto en el diseño |
|---|---|---|
| **Watchlist** | Los 13 pares (cultivo, país) que ya existen en el proyecto | Seed acotado y factible. Ver §7 |
| **Horizonte** | **Solo observado.** La aplicación no pronostica | Se elimina `PRONOSTICADO` del modelo. Fuente operativa = Forecast API con `past_days`, no Archive (§4) |
| **Contexto** | **MVP para demo a cliente potencial.** Aún no hay decisión de compra | Tier gratuito de Open-Meteo sirve ahora; es bloqueante solo si el cliente firma. Sin base de datos, sin infra nueva. Ver §12b (estrategia de demo) |

---

## 1. Diagnóstico: por qué el enfoque actual se queda corto

Hoy el sistema hace: `temperatura instantánea de 13 puntos → comparar contra rango → pintar color`.

Tres limitaciones estructurales:

| Limitación | Consecuencia |
|---|---|
| **Una sola variable** (temperatura actual) | No detecta lluvia, sequía, granizo, viento ni inundación |
| **Estado instantáneo, no evento** | "Ahora hace 31°C" ≠ "hubo una ola de calor de 5 días". Sin ventana temporal no hay evento, y sin evento no hay noticia |
| **Punto, no zona productora** | Una estación en Santiago no dice nada sobre "las manzanas del Maule". El usuario piensa en regiones productoras, no en coordenadas |

El cambio no es agregar variables al modelo actual. Es **invertir el sujeto del informe**: hoy el sujeto es la estación, debe ser el evento.

---

## 2. El insight central: separar detección de atribución

Toda la arquitectura propuesta se apoya en partir el problema en dos capas independientes:

```
┌─────────────────────────────────────────────────────────────┐
│ DETECCIÓN — meteorológica, agnóstica al cultivo             │
│                                                             │
│ "Entre el 26 y 28 de julio hubo una helada en Shaanxi,      │
│  China: mínima -3.2 °C, 6 horas bajo cero, 3 días."         │
│                                                             │
│ Entrada:  serie temporal de variables por región            │
│ Salida:   ClimaticEvent (tipo, zona, ventana, magnitud)     │
│ No sabe qué es un durazno.                                  │
└─────────────────────────────────────────────────────────────┘
                            │
                            ▼
┌─────────────────────────────────────────────────────────────┐
│ ATRIBUCIÓN — agronómica, específica por cultivo y etapa     │
│                                                             │
│ "Shaanxi produce manzana y pera. En julio ambas están en    │
│  DES (desarrollo de fruto). Una helada de -3 °C en DES es   │
│  CRÍTICA: daño por congelación en fruto."                   │
│                                                             │
│ Entrada:  ClimaticEvent + región + fenología + matriz vuln. │
│ Salida:   CropImpact[] (cultivo, etapa, severidad, daño)    │
└─────────────────────────────────────────────────────────────┘
```

**Por qué importa**: los detectores se prueban con series meteorológicas sintéticas sin saber de agronomía, y la matriz de vulnerabilidad se revisa con un agrónomo sin tocar código. Son las dos piezas que evolucionan a ritmos distintos y por manos distintas.

La lógica de umbrales térmicos actual (`thermalThresholds.data.ts`) **no se tira**: migra a la capa de atribución como caso particular de vulnerabilidad a helada/calor.

---

## 3. Modelo de dominio nuevo

```ts
type ClimaticEventType =
  | 'HELADA'          // frost
  | 'OLA_DE_CALOR'    // heat wave
  | 'LLUVIA_INTENSA'  // heavy rainfall
  | 'INUNDACION'      // flood
  | 'SEQUIA'          // drought
  | 'GRANIZO'         // hail (proxy, baja confianza)
  | 'VIENTO_FUERTE'   // damaging wind

type EventSeverity = 'LEVE' | 'MODERADO' | 'SEVERO' | 'EXTREMO'
type Confidence   = 'ALTA' | 'MEDIA' | 'BAJA'
type ImpactLevel  = 'NULO' | 'BAJO' | 'MEDIO' | 'ALTO' | 'CRITICO'

interface ClimaticEvent {
  id: string                    // `${regionId}|${type}|${startDate}`
  type: ClimaticEventType
  regionId: string
  startDate: string             // ISO date
  endDate: string
  ongoing: boolean              // sigue activo al cierre del informe
  severity: EventSeverity
  confidence: Confidence
  metrics: Record<string, number>   // p.ej. { minTempC: -3.2, hoursBelow0: 6 }
  narrative: string             // frase legible autogenerada
}

interface ProducingRegion {
  id: string                    // 'CN-SHAANXI'
  countryId: number
  name: string                  // 'Shaanxi'
  bbox: [number, number, number, number]   // [minLat, minLon, maxLat, maxLon]
  samplePoints: Array<{ lat: number; lon: number }>  // 3–9 puntos de muestreo
  crops: Array<{
    cropId: number
    shareOfNationalProduction?: number   // 0–1, para priorizar
    notes?: string
  }>
}

interface CropImpact {
  eventId: string
  regionId: string
  cropId: number
  stage: StageCode              // etapa fenológica activa ese mes
  impact: ImpactLevel
  mechanism: string             // 'Daño por congelación en fruto en desarrollo'
  expectedLossRange?: [number, number]   // % de rendimiento, si se conoce
}
```

`ClimaticEvent.id` como clave natural resuelve la deduplicación: una helada de 3 días es **un** evento que se actualiza, no tres alertas.

---

## 4. Fuentes de datos — qué es real y qué no

Verificado contra la documentación de Open-Meteo (julio 2026). Nombres de variables exactos:

| Evento | Variables | Confianza |
|---|---|---|
| **HELADA** | `temperature_2m_min` (daily), `temperature_2m` + `dew_point_2m` + `soil_temperature_0cm` (hourly, para duración y tipo radiativa/advectiva) | **ALTA** |
| **OLA_DE_CALOR** | `temperature_2m_max`, `temperature_2m_mean`, `apparent_temperature_max` | **ALTA** |
| **LLUVIA_INTENSA** | `precipitation_sum`, `precipitation_hours` (daily); `precipitation` (hourly, para mm/h) | **ALTA** |
| **SEQUIA** | `precipitation_sum` acumulada 30/60/90d vs climatología, `et0_fao_evapotranspiration`, `soil_moisture_9_to_27cm` | **MEDIA-ALTA** |
| **VIENTO_FUERTE** | `wind_gusts_10m_max` | **MEDIA** |
| **INUNDACION** | `river_discharge` + precipitación multi-día + saturación de suelo | **MEDIA** |
| **GRANIZO** | `cape` + `precipitation` convectiva + `wind_gusts_10m` — **proxy indirecto** | **BAJA** |

### Endpoints y su rol

Como el sistema es **solo observación**, la separación de roles importa:

| API | URL | Rol |
|---|---|---|
| **Forecast** | `https://api.open-meteo.com/v1/forecast` | **Fuente operativa diaria.** Se usa con `past_days` (hasta 92) y `forecast_days=0`. Entrega el pasado reciente **sin lag** |
| **Archive** | `https://archive-api.open-meteo.com/v1/archive` | **Solo seed**: climatología base (ERA5, desde 1940, 0.25°; ERA5-Land 0.1°) y showcase histórico (§12b). **Lag de 5 días** |
| **Flood** | `https://flood-api.open-meteo.com/v1/flood` | `river_discharge` (GloFAS v4, ~5 km). Post-MVP |

> ⚠️ **Detalle que cuesta caro si se pasa por alto**: la Archive API tiene **5 días de retraso**, así que no sirve para "qué pasó esta semana". La ventana operativa debe salir de la **Forecast API con `past_days`**, que entrega el pasado reciente del modelo sin lag. Archive queda solo para climatología y showcase histórico.

### Tres advertencias que condicionan el diseño

1. **Granizo no tiene fuente global confiable y gratuita.** CAPE alto + convección indica *condiciones favorables*, no ocurrencia. Se etiqueta `confidence: 'BAJA'` y en el informe aparece como "condiciones favorables a granizo", nunca como "hubo granizo". Fuentes reales existen pero son regionales (ESWD en Europa, NOAA SPC en EE.UU.) — evaluar solo si el cliente opera ahí.

2. **La Flood API entrega caudal crudo, sin períodos de retorno.** Para decir "inundación" hay que calcular el percentil propio: descargar la reanálisis 1984–2022 por región una vez y guardar P95/P99 de caudal como umbral. Sin ese paso, `river_discharge` es un número sin significado.

3. **Resolución de grilla ~5–25 km suaviza los extremos.** Una helada de fondo de valle no aparece en ERA5. El informe debe llevar etiqueta de confianza y el texto debe decir "modelo de reanálisis", no "medición".

### Presupuesto de llamadas

Open-Meteo acepta **coordenadas múltiples en una sola petición** (`latitude=-33.4,40.4,19.4&longitude=...`). Con 13 regiones × 5 puntos = 65 ubicaciones, la ejecución diaria son 1–2 llamadas. Muy holgado dentro del tier gratuito.

> ⚠️ **Licencia — no bloquea el MVP, sí bloquea la venta**: el tier gratuito de Open-Meteo es para uso **no comercial** (10k llamadas/día). Sirve perfecto para construir y demostrar. En el momento en que el cliente firme y el informe se distribuya como servicio pago, hay que contratar el plan comercial. Conviene tener el costo estimado a mano para la conversación comercial, no descubrirlo después.

---

## 5. Catálogo de detectores

Cada detector es una **función pura** `(serie, climatología) → DetectedEvent[]`, sin I/O, testeable con fixtures. Interfaz común:

```ts
interface EventDetector {
  readonly type: ClimaticEventType
  readonly requires: WeatherVariable[]
  detect(series: RegionWeatherSeries, climatology: RegionClimatology): ClimaticEvent[]
}
```

### Definiciones operativas

| Detector | Regla | Severidad |
|---|---|---|
| **HELADA** | `temperature_2m_min < 0 °C` en ≥1 día. Agrupa días consecutivos en un evento | Por mínima alcanzada y horas bajo cero: LEVE (0 a −2 °C), MODERADO (−2 a −4), SEVERO (−4 a −7), EXTREMO (< −7) |
| **OLA_DE_CALOR** | `temperature_2m_max` > P90 climatológico del mes durante ≥3 días consecutivos | Por exceso sobre P90 y duración |
| **LLUVIA_INTENSA** | `precipitation_sum` diaria > P99 climatológico **o** > 50 mm/24 h | Por mm acumulados y tasa horaria máxima |
| **SEQUIA** | Déficit acumulado 30/60/90 d vs normal 1991–2020 < −40 %, confirmado con balance hídrico (`precip − et0`) y humedad de suelo | Por magnitud del déficit y ventana |
| **VIENTO_FUERTE** | `wind_gusts_10m_max` > 60 km/h (daño mecánico, caída de fruta) | Por velocidad de ráfaga |
| **INUNDACION** | `river_discharge` > P95 propio **y** precipitación 72 h > P95 | Por percentil de caudal superado |
| **GRANIZO** | `cape` > 1000 J/kg **y** precipitación convectiva **y** ráfagas > 50 km/h, en ventana horaria | Siempre `confidence: BAJA` |

Los umbrales viven en un archivo de configuración, no hardcodeados en los detectores — se calibran sin tocar lógica.

**Orden de implementación por relación valor/riesgo**: HELADA → OLA_DE_CALOR → LLUVIA_INTENSA → SEQUIA → VIENTO → INUNDACION → GRANIZO.

---

## 6. Matriz de vulnerabilidad — el corazón del producto

Es lo que convierte un dato meteorológico en una noticia comercial. Estructura:

```ts
interface VulnerabilityRule {
  phenologyModel: PhenologyModel   // o cropId para casos específicos
  stage: StageCode
  eventType: ClimaticEventType
  magnitudeMin?: number            // p.ej. helada solo si < -2 °C
  impact: ImpactLevel
  mechanism: string
  expectedLossRange?: [number, number]
  source: string                   // trazabilidad agronómica
}
```

Ejemplos que ilustran por qué la etapa lo cambia todo:

| Modelo | Etapa | Evento | Impacto | Mecanismo |
|---|---|---|---|---|
| DECIDUOUS | FLO | HELADA (< −2 °C) | **CRÍTICO** | Muerte de flores y frutos recién cuajados; pérdida 30–90 % |
| DECIDUOUS | INV | HELADA (< −10 °C) | **NULO** | Dormancia — el frío **acumula horas frío**, es beneficioso |
| DECIDUOUS | PIN | LLUVIA_INTENSA | **ALTO** | Partidura (*cracking*) en cereza y uva de mesa |
| BERRY | COS | LLUVIA_INTENSA | **ALTO** | Pudrición (*Botrytis*), imposibilidad de cosechar |
| TROPICAL_FRUIT | cualquiera | HELADA | **CRÍTICO** | Sin tolerancia a helada en ninguna etapa |
| VEGETABLE | SIEM | INUNDACION | **CRÍTICO** | Pérdida total de plantación, requiere resiembra |
| VEGETABLE | BULBO | SEQUIA | **ALTO** | Bulbo pequeño, caída de calibre comercial |

Que **la misma helada sea NULA en dormancia y CRÍTICA en floración** es exactamente el valor diferencial frente a un servicio meteorológico genérico.

**Fuentes de referencia**: tablas de temperaturas críticas de WSU Tree Fruit, UC IPM, FAO Crop Calendar. Se citan en `source` por fila para que un agrónomo pueda auditar.

**Volumen inicial**: 4 modelos fenológicos × ~8 etapas relevantes × 7 eventos ≈ 220 combinaciones, pero la mayoría son NULO/BAJO. Arrancar con las ~60 filas de impacto MEDIO+ y dejar el resto como default NULO.

---

## 7. Regiones productoras — watchlist y el problema de las coordenadas

El watchlist queda fijado en los **13 pares (cultivo, país) que ya existen** en `mockData.ts` / `stations.data.ts`. Son 8 cultivos, 12 países, los 4 modelos fenológicos. Alcance perfectamente manejable.

### 🔴 Hallazgo bloqueante: las coordenadas actuales no son zonas productoras

Al revisar las 13 estaciones, **todas apuntan a capitales o centroides de país**, no a zonas de producción:

| Estación | Coordenada actual | Qué es realmente | Dónde se produce ese cultivo |
|---|---|---|---|
| ST-003 Mango, México | 19.43, −99.13 | **Ciudad de México** | Sinaloa / Nayarit |
| ST-004 Banano, Colombia | 4.71, −74.07 | **Bogotá** (2.600 m) | Urabá / Magdalena |
| ST-008 Manzana, Francia | 46.23, 2.21 | **Centroide de Francia** | Normandía / Valle del Loira |
| ST-013 Mango, India | 20.59, 78.96 | **Centroide de India** | Uttar Pradesh / Andhra |
| ST-012 Ajo, China | 30.57, 104.07 | **Chengdu** | Shandong (Jinxiang) |
| ST-001 Arándano, Chile | −33.45, −70.65 | **Santiago** | Ñuble / Biobío |
| ST-002 Uva, España | 40.42, −3.70 | **Madrid** | Vinalopó / Murcia |

Esto era inofensivo con el enfoque anterior (un gauge de temperatura en un punto arbitrario). **Con el enfoque nuevo es grave**: el informe va a afirmar "helada en zona productora de banano de Colombia" midiendo Bogotá, que está a 2.600 m y tiene un clima que no se parece en nada a Urabá. Sería peor que el sistema actual, porque ahora hace una afirmación concreta y verificable — y falsa.

**Es la primera tarea del seed, y es barata**: remapear 13 coordenadas a zonas productoras reales. Un par de horas de trabajo con fuentes FAO/USDA, no un proyecto.

### Estructura de región

- Cada región: bbox + 3–9 puntos de muestreo internos.
- El evento se detecta por punto y se **agrega a nivel región**: p.ej. helada si ≥40 % de los puntos la registran. Evita que un píxel de montaña dispare una falsa alarma sobre todo el valle.
- `shareOfNationalProduction` permite ordenar el informe por relevancia económica, no solo por severidad.
- Las 13 estaciones actuales se absorben como puntos de muestreo de su región (con la coordenada corregida).

> **Validación pendiente**: las zonas productoras propuestas arriba son de conocimiento general y deben confirmarse con el cliente o con fuente FAO/USDA antes de fijarlas en el seed. Es exactamente el tipo de dato que el cliente sabe mejor que nosotros — buena excusa para una conversación.

---

## 8. Climatología base

"Ola de calor" y "sequía" no existen sin saber qué es normal en ese lugar y mes.

- Script de seed que consulta la Archive API por región para **1991–2020** y precalcula, por mes: media, P10, P90, P99 de `temperature_2m_max`, `temperature_2m_min`, `precipitation_sum`.
- Para inundación: P95/P99 de `river_discharge` desde la reanálisis GloFAS 1984–2022.
- Resultado: `backend/data/climatology.json`, versionado. Se regenera una vez al año, no en runtime.

Sin esto los umbrales serían absolutos y globales — 35 °C es ola de calor en Francia y un martes normal en India.

---

## 9. Ciclo de vida del evento

```
detectar en ventana móvil observada (últimos 14 días, vía past_days)
        │
        ▼
  ¿existe evento con misma (regionId, type, startDate)?
        │
   sí ──┴── no
   │         │
   ▼         ▼
actualiza   crea nuevo
endDate,    (ongoing: true)
métricas
pico
   │
   ▼
si ya no aparece en la ventana y endDate < hoy → ongoing: false (CERRADO)
```

Persistencia: `backend/data/events.json` (append + update). No requiere base de datos en esta fase. Si el volumen crece o se necesita consulta histórica compleja, migrar a SQLite antes que a Postgres — cero operación adicional.

---

## 10. Estructura del informe nuevo

De "una página por estación con un gauge" a un informe orientado a noticia:

```
INFORME DE EVENTOS CLIMÁTICOS — 30 de julio de 2026
Ventana observada: 16–30 jul

RESUMEN
2 eventos críticos · 4 severos · 9 regiones · 6 cultivos afectados

──────────────────────────────────────────────────────────
🔴 HELADA — Shaanxi, China               26–28 jul (cerrado)
   Mínima −3.2 °C · 6 h bajo 0 °C · 3 días consecutivos
   Severidad: SEVERO · Confianza: ALTA (ERA5)

   CULTIVOS AFECTADOS
   • Manzana — etapa DES (desarrollo de fruto) — CRÍTICO
     Daño por congelación en fruto; pérdida estimada 30–60 %
   • Pera — etapa DES — CRÍTICO

   Shaanxi concentra ~18 % de la producción nacional de manzana
──────────────────────────────────────────────────────────
🟠 OLA DE CALOR — Valle Central, Chile    28 jul – 2 ago (EN CURSO)
   Máxima 34.1 °C · 5 días sobre P90 (28.3 °C)
   ...
──────────────────────────────────────────────────────────

SIN EVENTOS RELEVANTES
Murcia (ES) · Ica (PE) · Michoacán (MX) · ...
```

Principios:
- **Si no pasó nada, el informe es corto.** Un informe de 40 páginas diarias no se lee. Solo entra al cuerpo lo que supera un piso de severidad configurable.
- Eventos ordenados por `impacto × relevancia económica`, no por fecha.
- Cada evento lleva su etiqueta de confianza visible.
- Todo es **observado**. El informe nunca afirma qué va a pasar — solo qué pasó y qué sigue en curso.

---

## 11. Cambios en la API

```
GET  /api/regions                          → catálogo de regiones productoras
GET  /api/events?from=&to=&type=&severity=&country=&crop=&ongoing=
                                           → eventos filtrados con sus impactos
GET  /api/events/:id                       → detalle + serie temporal
POST /api/reports/generate                 → (existente) ahora genera informe de eventos
GET  /api/thresholds                       → (existente) se conserva, alimenta vulnerabilidad
```

---

## 12. Cambios en el frontend

- **Mapa**: polígonos/bbox de regiones coloreados por severidad máxima del evento activo, en vez de puntos por estación. Las estaciones quedan como capa opcional.
- **Panel lateral**: feed de eventos (reemplaza el panel de alertas por estación), filtrable por tipo de evento, cultivo, país y severidad.
- **Detalle de evento**: serie temporal de la variable relevante + lista de cultivos afectados con su etapa.
- Se conserva: `PhenologyCalendar`, `StationDetailDrawer` (como vista secundaria).

---

## 12b. Estrategia de demo — el riesgo de que no pase nada

Con solo observación, 13 regiones y una ventana de 14 días, existe un riesgo concreto y poco obvio: **el día de la demo puede no haber ningún evento**. Un informe que dice "sin eventos relevantes" es correcto pero no vende nada.

**Solución: modo showcase histórico.** Correr los mismos detectores sobre los **últimos 12–24 meses** vía Archive API (que ya hay que consultar para la climatología) y mostrar los eventos reales que el sistema *habría* detectado.

Ventajas:
- Costo marginal cero — reutiliza detectores y la infraestructura del seed de climatología.
- Es honesto: son eventos reales, con datos reales, no una simulación.
- Argumento comercial mucho más fuerte: *"esto es lo que habríamos avisado el año pasado"* con casos concretos que el cliente probablemente recuerda haber sufrido.
- Sirve además como **validación**: si el sistema no detecta una helada que el cliente sí recuerda, hay un bug o un umbral mal calibrado. Vale más que cualquier test unitario.

Recomendación: construir el showcase histórico **antes** que el informe diario. Valida los detectores y produce el material de venta en el mismo paso.

---

## 13. Fases de implementación

| Fase | Entregable | Depende de |
|---|---|---|
| **0. Datos base** | Cliente Open-Meteo ampliado (daily + hourly, `past_days`, coords múltiples). Repositorio de fenología que **por fin lee `MASTER_LARGO.csv`** | — |
| **1. Regiones** | ⚠️ **Remapear las 13 coordenadas a zonas productoras reales** (§7) + seed de `ProducingRegion` con puntos de muestreo. `GET /api/regions` | 0 |
| **2. Climatología** | Script de seed → `climatology.json` (normales y percentiles 1991–2020) | 1 |
| **3. Detectores** | HELADA, OLA_DE_CALOR, LLUVIA_INTENSA, SEQUIA + tests con fixtures | 0, 2 |
| **4. Atribución** | Matriz de vulnerabilidad + motor de impacto (evento × región × cultivo × etapa) | 1, 3 |
| **5. Showcase histórico** | Detectores sobre 12–24 meses de Archive → material de demo + validación (§12b) | 4 |
| **6. Persistencia** | `events.json`, dedup por clave natural, ciclo abierto/cerrado | 3 |
| **7. Informe** | PDF reestructurado + endpoints `/api/events` | 4, 6 |
| **8. Frontend** | Capa de regiones, feed de eventos, filtros | 7 |
| **9. Post-MVP** | VIENTO, INUNDACION, GRANIZO (baja confianza) | 3 |

**Ruta crítica: 0 → 1 → 2 → 3 → 4 → 5.** Al terminar la fase 5 ya existe la respuesta a "qué pasó, dónde y qué fruta afectó" **más el material de demo**, aunque se consulte por API sin PDF ni mapa nuevos. Ese es el punto natural para mostrarle algo al cliente y decidir si vale la pena seguir invirtiendo en presentación.

La fase 1 empieza por corregir coordenadas. Es barato y todo lo demás depende de que esté bien.

---

## 14. Riesgos y limitaciones

| Riesgo | Mitigación |
|---|---|
| 🔴 **Coordenadas actuales = capitales, no zonas productoras** | Bloqueante. Remapear las 13 antes de cualquier detección (§7, fase 1) |
| **Grilla ≠ realidad de campo.** ERA5 a 25 km no ve heladas de fondo de valle ni granizadas locales | Etiqueta de confianza en cada evento; lenguaje "modelo de reanálisis", no "medición". Muestreo multi-punto por región |
| **Demo sin eventos que mostrar** | Showcase histórico sobre 12–24 meses (§12b) |
| **Granizo sin fuente confiable** | Reportar como "condiciones favorables", nunca como ocurrencia. Evaluar fuentes regionales si el cliente opera en Europa/EE.UU. |
| **Matriz de vulnerabilidad es juicio agronómico** | Citar fuente por fila (WSU, UC IPM, FAO). Revisión con agrónomo antes de producción. Es dato editable, no código |
| **Fenología del CSV es referencial** | El propio README lo advierte: no refleja variedad, altitud ni manejo. El informe debe decir "etapa estimada". A futuro, permitir override por región |
| **Fatiga de alertas** | Piso de severidad configurable; deduplicación por evento; si no pasó nada, informe corto |
| **Licencia comercial de Open-Meteo** | No bloquea el MVP. Tener el costo estimado listo para la conversación comercial |
| **Sobreingeniería en fase MVP** | Sin base de datos, sin infra nueva. JSON en disco. Si el cliente firma y hace falta consulta histórica, SQLite antes que Postgres |

---

## 15. Qué se conserva y qué cambia

**Se conserva**
- Stack completo: Node/TS + Express + React + Leaflet, sin base de datos
- `thermalThresholds.data.ts` → migra a la matriz de vulnerabilidad (helada/calor)
- Los CSV fenológicos raíz → **por fin se usan** (hoy están inertes)
- Pipeline de PDF (`pdfkit`) y envío por Gmail
- `PhenologyCalendar` y el drawer de estación como vistas secundarias

**Se reemplaza**
- Estación puntual → región productora como unidad de análisis
- Estado instantáneo → evento con ventana temporal
- Alerta por umbral de temperatura → evento climático + impacto por cultivo y etapa
- Informe por estación con gauge → informe por evento ordenado por impacto

**Se agrega**
- Variables meteorológicas más allá de temperatura
- Climatología base para umbrales relativos
- Capa de detección de eventos
- Matriz de vulnerabilidad agronómica
- Persistencia y ciclo de vida de eventos

---

## 16. Decisiones

### Resueltas

| # | Decisión | Consecuencia |
|---|---|---|
| 1 | **Watchlist** = los 13 pares existentes (8 cultivos, 12 países) | Seed acotado. Sin expansión de catálogo en el MVP |
| 2 | **Solo observación**, sin pronóstico | Se elimina `horizon` del modelo. `forecast_days=0`. La fuente operativa es Forecast API + `past_days`, no Archive (lag de 5 días) |
| 3 | **MVP para demo**, cliente aún no compra | Sin base de datos ni infra nueva. Tier gratuito de Open-Meteo. Prioridad al contenido del informe sobre la presentación |

### Pendientes

1. **Zonas productoras reales**: validar el remapeo de las 13 coordenadas (§7). Es dato que el cliente maneja mejor que nosotros.
2. **Piso de severidad**: ¿desde qué nivel entra un evento al informe? Se puede arrancar con SEVERO+ y calibrar viendo el showcase histórico.
3. **Frecuencia del informe**: ¿diario aunque no haya nada, o solo cuando hay evento? Sugerencia: diario mientras sea demo (muestra que el sistema está vivo), por evento en producción.
