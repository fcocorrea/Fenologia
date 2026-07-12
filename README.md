# Crop Climate Monitor

> Monitor en tiempo real del estado fenológico de cultivos agrícolas, con alertas climáticas inteligentes por etapa de crecimiento, especie y ubicación geográfica.

---

## ¿Qué es este proyecto?

**AgroFenología Global** es una plataforma de monitoreo agroclimático que cruza datos meteorológicos en tiempo real con calendarios fenológicos globales para determinar si las condiciones climáticas actuales en una zona de producción son propicias para el cultivo que se está desarrollando, según la etapa en que se encuentra.

El sistema es similar en concepto a [Crop Monitor (cropmonitor.org)](https://www.cropmonitor.org/), pero orientado a un catálogo amplio de frutas y verduras en múltiples países, con soporte para ambos hemisferios y distintos tipos climáticos.

---

## Problema que resuelve

Los productores agrícolas necesitan saber, en cualquier momento del año, si el clima de su zona representa un **riesgo** para su cultivo en su etapa actual (siembra, vegetativo, floración, desarrollo, cosecha, etc.). Una helada durante la floración o una ola de calor en la etapa de pinzado puede arruinar una temporada completa.

Este sistema automatiza esa vigilancia y **dispara alertas** cuando detecta condiciones que no se alinean con los rangos óptimos esperados para ese cultivo, en ese país, en ese mes.

---

## Datos base: Maestro Fenológico Global

El sistema está alimentado por una base de datos fenológica (`MASTER_FENOLOGIA.csv`) con las siguientes dimensiones:

| Campo | Descripción |
|---|---|
| **Producto** | Nombre del cultivo (ej: Arándano, Banano, Ajo) |
| **Categoría** | Tipo de cultivo (Fruta tropical/subtropical, Berry / fruta menor, Verdura / hortaliza) |
| **País** | País de producción (30 países cubiertos) |
| **Hemisferio** | Norte / Sur (determina inversión estacional) |
| **Clima del país** | Tipología climática (Mediterráneo, Tropical, Continental, Altiplano, etc.) |
| **Producción relevante** | Si el país es productor significativo de ese cultivo |
| **Ene–Dic** | Etapa fenológica activa en cada mes del año |
| **Comentario** | Notas específicas por variedad o zona |
| **Fuente** | FAO Crop Calendar, UE calendar, calendarios sectoriales |

### Etapas fenológicas codificadas

| Código | Etapa | Descripción |
|---|---|---|
| `SIEM` | Siembra | Período de siembra o plantación |
| `VEG` | Vegetativo | Crecimiento vegetativo activo |
| `FLO` | Floración | Apertura de flores, polinización |
| `DES` | Desarrollo de fruto | Cuajado y engrosamiento del fruto |
| `PIN` | Pinzado / Pre-cosecha | Fruto en maduración final |
| `COS` | Cosecha | Período de recolección |
| `INV` | Dormancia / Invierno | Planta en reposo, sin actividad activa |
| `BULBO` | Bulbificación | Formación del bulbo (ej: ajo, cebolla) |
| `BOTON` | Botón floral | Formación del botón (ej: alcachofa) |

> Una misma celda puede contener múltiples etapas simultáneas separadas por `/`, como `FLO/DES` o `SIEM/VEG/COS`, lo que indica solapamiento de etapas (frecuente en climas tropicales).

### Países cubiertos

**América del Sur:** Chile, Argentina, Bolivia, Perú, Ecuador, Colombia, Venezuela, Brasil  
**América Central y México:** Costa Rica, Guatemala, México, Panamá, Honduras, El Salvador  
**América del Norte:** Estados Unidos  
**Europa:** España, Italia, Francia, Polonia, Turquía, Grecia, Rusia  
**África:** South Africa  
**Asia y Oceanía:** China, India, Filipinas, Tailandia, Vietnam, Australia, New Zealand

---

## Arquitectura del sistema

```
┌─────────────────────────────────────────────────────────┐
│                     FRONTEND                            │
│   Mapa interactivo · Dashboard por cultivo · Alertas    │
└───────────────────┬─────────────────────────────────────┘
                    │
┌───────────────────▼─────────────────────────────────────┐
│                  API / BACKEND                          │
│                                                         │
│  ┌──────────────────┐    ┌──────────────────────────┐   │
│  │  Motor de Alertas│    │  Servicio Fenológico     │   │
│  │  · Comparación   │    │  · Consulta MASTER_FENO  │   │
│  │    clima vs rango│    │  · Etapa actual por mes  │   │
│  │  · Disparo alerts│    │  · Rango óptimo por etapa│   │
│  └────────┬─────────┘    └──────────────────────────┘   │
│           │                                             │
│  ┌────────▼─────────────────────────────────────────┐   │
│  │           Capa de Datos                          │   │
│  │  · BD Fenológica (MASTER_FENOLOGIA)              │   │
│  │  · API Clima (OpenWeatherMap / ERA5 / NOAA)      │   │
│  │  · Rangos térmicos por etapa y cultivo           │   │
│  │  · Historial de alertas                          │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

---

## Funcionalidades principales

### 1. Mapa global de cultivos
Vista tipo heatmap con el estado actual de cada combinación país–cultivo, codificado por color según el nivel de riesgo climático detectado.

### 2. Consulta fenológica
Dado un cultivo, un país y el mes actual, el sistema devuelve:
- La etapa o etapas fenológicas en curso
- Los rangos de temperatura óptimos para esa etapa
- Si la climatología histórica del lugar es compatible
- Si las condiciones actuales (datos en tiempo real) se encuentran dentro del rango esperado

### 3. Motor de alertas climáticas
El sistema evalúa continuamente los datos climáticos recibidos contra los umbrales por etapa y dispara alertas cuando detecta:

| Tipo de alerta | Descripción |
|---|---|
| 🔴 **Helada en floración** | Temperaturas < umbral mínimo durante etapa FLO |
| 🟠 **Calor excesivo en desarrollo** | Temperaturas > umbral máximo durante etapa DES |
| 🟡 **Estrés hídrico** | Precipitación insuficiente en etapa VEG o DES |
| 🔵 **Frío tardío** | Temperaturas anómalas durante etapa SIEM |
| ⚪ **Sin datos suficientes** | Cultivo referencial sin validación de campo |

### 4. Calendario visual por cultivo
Vista mensual (tipo Gantt) que muestra las etapas fenológicas a lo largo del año para un cultivo y país específicos, superpuesta con los datos climáticos históricos y actuales.

### 5. Panel de producción relevante
Filtra automáticamente los países donde el cultivo tiene producción significativa (`Producción relevante = Sí`), priorizando el monitoreo donde más importa.

---

## Estructura del repositorio

```
agrofenologia-global/
├── data/
│   ├── master_fenologia.xlsx          # Fuente de verdad fenológica
│   ├── rangos_termicos/               # JSON con umbrales por cultivo/etapa
│   └── paises_coords.json             # Coordenadas y metadata geográfica
│
├── backend/
│   ├── api/
│   │   ├── fenologia.py               # Endpoints: etapa actual, calendario
│   │   ├── clima.py                   # Integración con APIs meteorológicas
│   │   └── alertas.py                 # Motor de generación de alertas
│   ├── services/
│   │   ├── fenologia_service.py       # Lógica de negocio fenológica
│   │   ├── clima_service.py           # Normalización de datos climáticos
│   │   └── alerta_engine.py           # Evaluación de condiciones y umbrales
│   └── models/
│       ├── cultivo.py                 # Modelo de datos: Cultivo
│       ├── registro_fenologico.py     # Modelo: etapa por país/mes
│       └── alerta.py                  # Modelo: Alerta climática
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── MapaGlobal/            # Mapa interactivo principal
│   │   │   ├── CalendarioFenologico/  # Vista Gantt por cultivo
│   │   │   ├── PanelAlertas/         # Bandeja de alertas activas
│   │   │   └── FichaProducto/        # Detalle por cultivo + país
│   │   └── pages/
│   │       ├── Dashboard.jsx
│   │       ├── Cultivos.jsx
│   │       └── Alertas.jsx
│
├── scripts/
│   ├── ingest_fenologia.py            # Importación del Excel maestro
│   └── seed_rangos_termicos.py        # Carga inicial de rangos óptimos
│
├── docs/
│   ├── rangos_termicos_por_etapa.md   # Documentación de umbrales
│   └── fuentes_datos.md               # Fuentes y metodología
│
├── tests/
│   ├── test_fenologia_service.py
│   └── test_alerta_engine.py
│
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## Instalación y configuración

### Requisitos
- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- Cuenta en OpenWeatherMap API (o ERA5 / NOAA para datos históricos)

### Variables de entorno

Copia `.env.example` a `.env` y configura:

```env
# Base de datos
DATABASE_URL=postgresql://user:password@localhost:5432/agrofenologia

# API Climática
WEATHER_API_KEY=tu_clave_openweathermap
WEATHER_API_URL=https://api.openweathermap.org/data/2.5

# Alertas
ALERT_EMAIL_SMTP=smtp.tuservicio.com
ALERT_EMAIL_FROM=alertas@agrofenologia.com

# Frecuencia de actualización climática (minutos)
CLIMA_REFRESH_INTERVAL=60
```

### Setup rápido con Docker

```bash
git clone https://github.com/tu-org/agrofenologia-global.git
cd agrofenologia-global

cp .env.example .env
# Edita .env con tus credenciales

docker-compose up -d

# Importar datos fenológicos base
docker-compose exec backend python scripts/ingest_fenologia.py
docker-compose exec backend python scripts/seed_rangos_termicos.py
```

La aplicación estará disponible en `http://localhost:3000`.

---

## Abrir el panel desde la terminal (setup actual)

El repositorio actual usa Node.js/TypeScript (Express + Vite) para levantar el panel:

```bash
# Backend (API) — terminal 1
cd backend
npm install
npm run dev

# Frontend (panel) — terminal 2
cd frontend
npm install
npm run dev
```

El panel queda disponible en la URL que imprime Vite (por defecto `http://localhost:5173`).

---

## API — Endpoints principales

### Obtener etapa fenológica actual

```http
GET /api/fenologia/{cultivo}/{pais}?mes=5
```

**Respuesta:**
```json
{
  "cultivo": "Arándano",
  "pais": "Chile",
  "hemisferio": "Sur",
  "mes": 5,
  "etapas_activas": ["COS"],
  "descripcion": "Período de cosecha",
  "produccion_relevante": true,
  "comentario": "Referencial; validar por zona/variedad"
}
```

### Consultar estado climático vs. rango óptimo

```http
GET /api/clima/estado/{cultivo}/{pais}
```

**Respuesta:**
```json
{
  "cultivo": "Arándano",
  "pais": "Chile",
  "etapa_actual": "COS",
  "temperatura_actual_c": 14.2,
  "rango_optimo": { "min": 10, "max": 22 },
  "estado": "OPTIMO",
  "alerta": null
}
```

### Listar alertas activas

```http
GET /api/alertas?pais=Chile&cultivo=Arándano&severidad=alta
```

---

## Lógica de alertas — Criterios de evaluación

El motor de alertas evalúa cada cultivo activo según su etapa del mes y los datos climáticos recibidos. La evaluación considera:

**Temperatura** (umbral mínimo y máximo por etapa)
- Floración (FLO): especialmente sensible a heladas y calor extremo
- Desarrollo de fruto (DES): sensible al calor excesivo
- Siembra (SIEM): sensible al frío excesivo

**Precipitación**
- Déficit hídrico en etapas de alta demanda (VEG, DES)
- Exceso de lluvia durante cosecha (COS) — riesgo de pudrición

**Índice de riesgo combinado**
```
Riesgo = f(delta_temperatura, delta_precipitacion, criticidad_etapa, produccion_relevante)
```

Donde `criticidad_etapa` asigna mayor peso a etapas irreversibles como FLO (la floración no se recupera).

---

## Fuentes de datos

| Fuente | Uso |
|---|---|
| FAO Crop Calendar | Base del calendario fenológico por especie y país |
| UE Agricultural Calendar | Validación para países europeos |
| Calendarios sectoriales por país | Ajuste regional y por variedad |
| Regla hemisferio/clima | Inversión estacional Sur/Norte y ajuste climático |
| OpenWeatherMap / ERA5 | Datos climáticos en tiempo real e históricos |

> **Nota metodológica:** Todos los calendarios son referenciales y deben validarse por zona específica y variedad. Las ventanas temporales en climas tropicales suelen solaparse (varias etapas simultáneas o floraciones escalonadas).

---

## Cultivos incluidos (muestra)

**Frutas tropicales/subtropicales:** Açaí, Banano, Mango, Papaya, Maracuyá, Piña, Lichi, Rambután...  
**Berries / frutas menores:** Arándano, Frambuesa, Frutilla, Mora, Grosella...  
**Verduras y hortalizas:** Acelga, Ajo, Alcachofas, Ají Amarillo, Ají Limo, Apio, Arroz, Cebolla, Tomate, Papa...

El catálogo completo cubre más de **80 cultivos × 30 países**, con calendario mensual por hemisferio.

---

## Contribuir

1. Haz fork del repositorio
2. Crea una rama: `git checkout -b feature/nueva-funcionalidad`
3. Haz commit de tus cambios: `git commit -m 'feat: agrego cultivo X'`
4. Push a la rama: `git push origin feature/nueva-funcionalidad`
5. Abre un Pull Request

Para agregar o corregir datos fenológicos, edita el archivo `data/master_fenologia.xlsx` y documenta la fuente en `docs/fuentes_datos.md`.

---

## Licencia

MIT License — ver `LICENSE` para más detalles.

---

## Créditos

Calendarios fenológicos basados en FAO Crop Calendar, UE Agricultural Calendar y calendarios sectoriales por país. Los datos son referenciales y deben validarse con información local de cada zona productiva.