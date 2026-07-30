# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

AgroFenología Global / "Crop Climate Monitor" — a dashboard that cross-references a phenological calendar (crop growth stage by country/month) with live weather data to flag when a station's current temperature falls outside the optimal range for the crop's active growth stage. Two independent Node/TypeScript apps in one repo: `backend/` (Express API + daily PDF report) and `frontend/` (Vite + React + Leaflet dashboard). There is no shared package — types and station data are hand-duplicated between the two (see "Duplicated station data" below).

Read `README.md` for the product framing and full API examples.

## Getting started (first run)

```bash
# 1. Backend env vars (Gmail SMTP for the daily PDF report — optional for local dev,
#    report generation just logs a warning and skips the email if unset)
cp backend/.env.example backend/.env
# edit backend/.env: GMAIL_USER, GMAIL_APP_PASSWORD (Google "app password", not your
# account password: https://myaccount.google.com/apppasswords), REPORT_EMAIL_TO

# 2. Install deps for both apps
cd backend && npm install && cd ..
cd frontend && npm install && cd ..

# 3. Run both (Windows, opens two terminal windows)
./start-dev.bat
# — or manually in two terminals —
cd backend && npm run dev    # http://localhost:3001
cd frontend && npm run dev   # http://localhost:5173
```

Frontend defaults to `http://localhost:3001` for the API (`VITE_API_URL` env var overrides it). No database, no external services required to see the dashboard — thresholds and station data are hardcoded, live temperature comes straight from the public Open-Meteo API.

## Commands

```bash
# Run both apps (Windows, opens two terminal windows)
./start-dev.bat

# Backend — http://localhost:3001
cd backend
npm install
npm run dev          # tsx watch src/index.ts
npm run build        # tsc -> dist/
npm start            # node dist/index.js
npm test             # tsx --test src/**/*.test.ts (node:test + node:assert/strict)

# Run a single backend test file
npx tsx --test src/thermalThresholdRepository.test.ts

# Frontend — http://localhost:5173
cd frontend
npm install
npm run dev
npm run build         # tsc && vite build
npm run preview
```

No lint config, no frontend tests. Backend tests are colocated (`*.test.ts` next to the module) using bare `node:test`, with `// #given / #when / #then` comments.

## Data flow

1. **Phenological ground truth** lives in root-level CSVs (`MASTER_FENOLOGIA.csv`, `MASTER_LARGO.csv`, `PRODUCTOS.csv`, `PAISES.csv`, `REGLAS.csv`, `FUENTES.csv`, `RESUMEN.csv`) — 69 crops × 30 countries, referenced by `README.md`. **The running app does not currently read these CSVs at all**: station→crop→country→active-stage assignments are hardcoded in `frontend/src/data/mockData.ts` and mirrored in `backend/src/stations.data.ts`.
2. **Thermal thresholds** (min/opt/max temps per crop-phenology-model × growth-stage, with optional per-country override) are hardcoded in `backend/src/thermalThresholds.data.ts`, served via `GET /api/thresholds`, and consumed by the frontend at `frontend/src/services/thermalThresholds.ts`.
3. **Live temperature** comes from the free Open-Meteo API, called directly from the browser per station (`frontend/src/services/openMeteo.ts`) — the backend's own `backend/src/weather.ts` (same Open-Meteo call) is used only by the PDF report path, not by the live dashboard.
4. **Classification** (`CRITICAL_LOW` / `WARNING_LOW` / `OPTIMAL` / `WARNING_HIGH` / `CRITICAL_HIGH` / `NO_DATA`) happens independently in three places against the same threshold shape — keep them in sync when changing the rule: `frontend/src/hooks/useWeatherReadings.ts`, `frontend/src/components/map/HeatmapMap.tsx` (grid layer), and `backend/src/reportService.ts`.
5. Every 15 minutes (`REFRESH_INTERVAL_MS` in `useWeatherReadings.ts`) the frontend re-fetches all station temperatures, reclassifies, and POSTs any station currently in an alert state to `POST /api/alerts/log`, which appends deduped rows to `backend/data/alerts_log.csv` (not git-tracked).
6. Once a day at 9:00am server-local time (`backend/src/reportScheduler.ts`, plain `setTimeout`/`setInterval`, no cron dependency, only fires while `npm run dev`/`npm start` is actually running), the backend generates a PDF (`backend/src/pdfReport.ts`) summarizing all stations and emails it via Gmail SMTP (`backend/src/mailer.ts`, needs `GMAIL_USER`/`GMAIL_APP_PASSWORD`/`REPORT_EMAIL_TO` in `backend/.env`). Trigger manually with `curl -X POST http://localhost:3001/api/reports/generate`. Details in `backend/REPORTS.md`.

## Duplicated station data

`frontend/src/data/mockData.ts` and `backend/src/stations.data.ts` define the same crops/countries/stations independently (same ids) because there's no shared package between the two apps. **When adding/removing/editing a station or crop, update both files.** This is a known, deliberate tradeoff (see `backend/REPORTS.md` "Notas") — don't try to unify them into a shared package as a drive-by fix.

## Type duplication

`backend/src/types.ts` and `frontend/src/types/index.ts` define overlapping-but-not-identical domain types (`PhenologyModel`, `StageCode`, `AlertState`, `ThermalThreshold`, `Crop`, `Country`...). Backend's `AlertState` has no lifecycle concept; frontend's `Alert` interface adds `AlertLifecycleState` (`OPEN`/`RESOLVED`/`EXPIRED`) on top of the shared `AlertState` climate classification — don't conflate the two enums.

## Repo quirk

`node_modules/` for both `backend/` and `frontend/` are committed to git (no `.gitignore` — it was deliberately removed, see git log). Don't `git add -A` blindly; check `git status` output before staging.
