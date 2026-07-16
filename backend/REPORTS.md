# Informe Fenológico — PDF diario

Genera un PDF (portada + resumen + una página por estación con el gauge de
temperatura) y lo envía por correo todos los días a las 9:00am hora local del
servidor. También se guarda en `backend/data/reports/`.

## Activación

1. Copia el archivo de ejemplo:
   ```
   cp backend/.env.example backend/.env
   ```
2. Completa en `backend/.env`:
   - `GMAIL_USER` — la cuenta Gmail que envía el correo.
   - `GMAIL_APP_PASSWORD` — una [contraseña de aplicación](https://myaccount.google.com/apppasswords)
     de Google (no la contraseña normal de la cuenta).
   - `REPORT_EMAIL_TO` — destinatario(s), separados por coma.
3. Arranca el backend normalmente:
   ```
   cd backend && npm run dev
   ```
   El scheduler queda armado apenas el proceso levanta; el correo solo sale
   si el proceso backend sigue corriendo a las 9:00am (no hay servicio/daemon
   aparte, solo `npm run dev` / `npm start`).

## Probar sin esperar a las 9am

```
curl -X POST http://localhost:3001/api/reports/generate
```

Genera y envía el informe de inmediato. Responde `{ path, stationCount }` o
un error 500 si falla (por ejemplo, credenciales SMTP inválidas). Si
`GMAIL_USER`/`GMAIL_APP_PASSWORD` no están configurados, el PDF igual se
guarda en disco y solo se omite el envío de correo (se loguea un warning).

## Flujo de pruebas → producción

1. Durante pruebas, deja `REPORT_EMAIL_TO=fjcorreaa@gmail.com` (valor por
   defecto) y valida que el PDF llegue bien formado.
2. Una vez confirmado, cambia en `.env`:
   ```
   REPORT_EMAIL_TO=ras@fullfrut.com
   ```
   y reinicia el backend.

## Dónde está cada pieza

| Archivo | Rol |
|---|---|
| `src/pdfReport.ts` | Dibuja el PDF (portada, tabla resumen, páginas por estación con el gauge) |
| `src/reportService.ts` | Junta datos de Open-Meteo + umbrales térmicos, clasifica el estado, guarda el PDF |
| `src/mailer.ts` | Envío por Gmail SMTP (nodemailer) |
| `src/reportScheduler.ts` | Dispara a las 9:00am (sin librería de cron, `setTimeout`/`setInterval` de 24h) |
| `src/stations.data.ts` | Copia server-side de las estaciones (mantener sincronizada con `frontend/src/data/mockData.ts`) |
| `src/weather.ts` | Fetch de temperatura actual a Open-Meteo desde el backend |
| `POST /api/reports/generate` | Endpoint manual para generar/enviar sin esperar al cron |

## Notas

- Si agregas o quitas estaciones/cultivos, actualiza tanto
  `frontend/src/data/mockData.ts` como `backend/src/stations.data.ts` (están
  deliberadamente duplicados, no hay paquete compartido entre frontend y
  backend).
- Los PDFs generados en `backend/data/reports/` están en `.gitignore`, no se
  versionan.
