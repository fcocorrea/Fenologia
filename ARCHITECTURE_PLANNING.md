# ARCHITECTURE PLANNING — Crop Climate Monitor

> **Status**: **FROZEN v1.0** — design ready for implementation kickoff
> **Author**: Senior Software Architect (AgTech)
> **Scope**: Conceptual architecture, data model, mock data strategy, and class design for a thermal heatmap monitoring system over the existing phenological master (`MASTER_FENOLOGIA.csv`, `PRODUCTOS.csv`, `PAISES.csv`, `REGLAS.csv`).
> **Out of scope (this phase)**: Real weather API integration, frontend implementation, authentication, notification fan-out.

> All 7 open questions resolved by product/business. See **§7 — Resolved Decisions & Architectural Impact** for the full record and traceability.

---

## 0. Context Recap (Data Inventory)

The following CSV assets in the local directory form the **source of truth** for the phenological layer:

| File | Role | Key Columns |
|---|---|---|
| `PRODUCTOS.csv` | Crop catalog with phenological model | `Producto, Categoría, Modelo fenológico (tropical_fruit, vegetable, berry, deciduous), Prioridad` |
| `PAISES.csv` | Country catalog | `País, Hemisferio (Norte/Sur), Clima dominante` |
| `REGLAS.csv` | Phenological stage dictionary | `Código (FLO, DES, PIN, COS, SIEM, VEG, INV, BULBO, BOTON, BROT, PROD), Descripción, Uso` |
| `MASTER_FENOLOGIA.csv` | Wide matrix: stages per month per (Producto × País) | `Producto;País;Ene…Dic` (cell values can be combined: `FLO/DES/COS`) |
| `MASTER_LARGO.csv` | Same data normalized (one row per month) | `Producto;País;Mes;Mes número;Estado` |
| `FUENTES.csv` | Data provenance references | FAO Crop Calendar, UE calendar, GEOGLAM, UC IPM |
| `RESUMEN.csv` | Dataset metrics | 69 productos × 30 países = 2070 filas; 22.212 filas largas |

### Key observations driving the design

1. **Cells can contain multiple simultaneous stages** (e.g. `FLO/DES/COS` in tropical zones). The data model treats the active stage attribute as a **set**, not a scalar.
2. **Hemisphere governs seasonality** — same crop in Chile (Sur) vs. Spain (Norte) has inverted calendars. The phenological resolver trusts the row directly (already pre-computed per country) and **does not** apply hemisphere inversion at runtime.
3. **Thermal thresholds are NOT in the CSVs.** They live in a dedicated `ThermalThresholdRepository` with a **global default + per-country override hierarchy** (Decision §7.1).
4. **`Modelo fenológico`** (tropical_fruit / vegetable / berry / deciduous) is the natural key for global-default threshold lookup → ~44 default rows, growing per country as overrides arrive.

---

## 1. Requirements Analysis & Data Modeling

### 1.1 Functional contract of the thermal evaluator

Given **(crop, country, current_month, current_temperature, measurement_point)**, the system produces:

1. The **set of active phenological stages** for that (crop, country, month) — looked up from `MASTER_LARGO`.
2. The **applicable thermal range** for the **highest-criticality active stage** of that crop's phenological model, with country-specific override if present, falling back to the global default.
3. A **classification** of the current temperature into one of six `AlertState` buckets.
4. A decision on whether to **open, update, auto-resolve, or do nothing** to a stateful `Alert` entity.

### 1.2 Lookup strategy — "Is this crop in its optimal range?"

The evaluation is a **3-stage funnel**:

```
┌──────────────────────────────────────────────────────────────────┐
│ STAGE A — Phenological lookup (data-driven, deterministic)       │
│                                                                  │
│   Input:  (Producto, País, MesActual)                            │
│   Source: MASTER_LARGO.csv  (or in-memory dict)                  │
│   Output: SetOfStages = {FLO, DES, COS}  (1..N stage codes)      │
│                                                                  │
│   Edge case: empty set → crop is dormant or out-of-season        │
│              → point is HIDDEN from default heatmap (§7.6)       │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│ STAGE B — Threshold resolution (CRITICALITY WEIGHTING — §7.2)    │
│                                                                  │
│   Input:  (Modelo fenológico, SetOfStages, country_id)           │
│   Sources:                                                       │
│     - GrowthStage.criticality_rank  (config table)               │
│     - ThermalThresholdRepository:                                │
│         1. lookup (model, stage, country_id)  ← override         │
│         2. fallback (model, stage, country_id=NULL)  ← default   │
│                                                                  │
│   Algorithm:                                                     │
│     dominant_stage = argmax(stage.criticality_rank ∀ stage ∈ S)  │
│     threshold      = ThresholdRepo.get(model, dominant_stage,    │
│                                        country_id)               │
│                                                                  │
│   Rationale: FLO + DES + COS overlap → FLO dominates entirely.   │
│   Flowering is irreversible; averaging ranges would mask frost   │
│   risk during the crop's most vulnerable biological state.       │
└──────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌──────────────────────────────────────────────────────────────────┐
│ STAGE C — Classification + alert lifecycle decision              │
│                                                                  │
│   Input:  (CurrentTemp, EffectiveRange, PreviousState,           │
│           ExistingOpenAlert?)                                    │
│   Output: NewState ∈ AlertState                                  │
│           AlertAction ∈ {NONE, OPEN, AUTO_RESOLVE}               │
└──────────────────────────────────────────────────────────────────┘
```

### 1.3 Criticality ranking (default, configurable)

Stage criticality is **data, not code** — kept in a config table so agronomists can tune without code change.

| Stage | Code | Default rank | Rationale |
|---|---|---|---|
| Floración | `FLO` | **10** | Irreversible; frost/heat in flowering destroys the season |
| Desarrollo de fruto | `DES` | 9 | Fruit damage is permanent for that cycle |
| Brotación | `BROT` | 8 | Once-per-cycle; failed bud-break = lost branches |
| Pinta / maduración | `PIN` | 7 | Affects final quality, partially salvageable |
| Bulbificación | `BULBO` | 7 | Bulb formation drives commercial yield |
| Botón floral | `BOTON` | 7 | Artichoke yield depends on bud integrity |
| Vegetativo | `VEG` | 5 | Plant can recover from stress |
| Siembra | `SIEM` | 5 | Replantable if seedlings fail |
| Cosecha | `COS` | 4 | Harvest can be retimed |
| Producción controlada | `PROD` | 3 | Greenhouse — climate is controlled |
| Invernancia | `INV` | 1 | Dormant; thermal exposure is design-of-the-plant |

### 1.4 Alert State Machine (climatic state — NOT lifecycle)

The **climatic** state of each point is one of six values:

| State | Predicate (T = current temp) | Severity | Color (heatmap) | Typical action |
|---|---|---|---|---|
| `CRITICAL_LOW` | `T < T_crit_min` | 🔴 Critical | Dark blue | Frost protection, emergency review |
| `WARNING_LOW` | `T_crit_min ≤ T < T_opt_min` | 🟡 Warning | Light blue | Monitor closely, prepare mitigations |
| `OPTIMAL` | `T_opt_min ≤ T ≤ T_opt_max` | 🟢 OK | Green | None |
| `WARNING_HIGH` | `T_opt_max < T ≤ T_crit_max` | 🟠 Warning | Orange | Shade, increase irrigation |
| `CRITICAL_HIGH` | `T > T_crit_max` | 🔴 Critical | Dark red | Heat emergency protocol |
| `NO_DATA` | sensor offline OR no phenological activity | ⚪ Informational | Grey | Sensor diagnostic (or hidden, §7.6) |

```mermaid
stateDiagram-v2
    [*] --> NO_DATA
    NO_DATA --> OPTIMAL: first reading in range
    NO_DATA --> WARNING_LOW: first reading low
    NO_DATA --> WARNING_HIGH: first reading high

    OPTIMAL --> WARNING_LOW: T < T_opt_min
    OPTIMAL --> WARNING_HIGH: T > T_opt_max

    WARNING_LOW --> OPTIMAL: T recovers
    WARNING_LOW --> CRITICAL_LOW: T < T_crit_min
    CRITICAL_LOW --> WARNING_LOW: T > T_crit_min

    WARNING_HIGH --> OPTIMAL: T recovers
    WARNING_HIGH --> CRITICAL_HIGH: T > T_crit_max
    CRITICAL_HIGH --> WARNING_HIGH: T < T_crit_max

    OPTIMAL --> NO_DATA: sensor timeout
    WARNING_LOW --> NO_DATA: sensor timeout
    WARNING_HIGH --> NO_DATA: sensor timeout
    CRITICAL_LOW --> NO_DATA: sensor timeout
    CRITICAL_HIGH --> NO_DATA: sensor timeout
```

**Debounce policy**: transitions into a *warning* state require **2 consecutive confirming readings** (≈ 120 s) to prevent flapping. Transitions into a **critical** state bypass debounce — frost cannot wait.

### 1.5 Alert Lifecycle (stateful entity — §7.5)

Climate state transitions do not directly emit fire-and-forget events. They drive the lifecycle of a stateful **`Alert`** entity persisted to PostgreSQL.

| Lifecycle | Meaning | Transition trigger |
|---|---|---|
| `OPEN` | Newly detected adverse condition, not yet acknowledged | Climate state crosses into `WARNING_*` or `CRITICAL_*` and no open alert exists for that point+stage |
| `ACKNOWLEDGED` | Operator has seen it; suppresses re-notification but does NOT close it | Operator action via API; required field: `acknowledged_by`, optional `acknowledgement_note` |
| `RESOLVED` | Adverse condition is over | Auto: climate state returns to `OPTIMAL` and stays for 3 consecutive readings. Manual: operator action |
| `EXPIRED` | Open beyond SLA without acknowledgement | Background sweeper (configurable, e.g. 4 h for `CRITICAL_*`, 24 h for `WARNING_*`) |

```mermaid
stateDiagram-v2
    [*] --> OPEN: climate enters WARNING/CRITICAL
    OPEN --> ACKNOWLEDGED: operator ack
    OPEN --> RESOLVED: auto-resolve (climate normalized)
    OPEN --> EXPIRED: SLA breach
    ACKNOWLEDGED --> RESOLVED: auto-resolve or manual close
    EXPIRED --> ACKNOWLEDGED: late ack (audit trail kept)
    EXPIRED --> RESOLVED: manual close
    RESOLVED --> [*]
```

**Auto-resolution rule (commercial intent)**: when the climate state returns to `OPTIMAL` and persists for 3 consecutive readings (~3 minutes), the matching open/acknowledged alert is auto-resolved with `resolution_kind = AUTO`. Manual resolution carries `resolution_kind = MANUAL` and required `resolved_by`. This produces clean MTTA / MTTR metrics for the customer dashboard.

**Re-opening policy**: once `RESOLVED`, a new event creates a **new** `Alert` row. Alert history is append-only. This preserves the audit trail (§7.4) and lets the product surface "frost event #3 in 14 days at field X" insights.

### 1.6 Spatial model — stations + interpolated grid (§7.3)

Two distinct geometric entities coexist:

| Entity | Geometry | Source | Role |
|---|---|---|---|
| `MeasurementPoint` | Explicit lat/lon | Physical (eventually) sensor; today, mock | Authoritative reading anchor — what the customer trusts |
| `GridCell` | Regular grid `(grid_x, grid_y)` at fixed resolution (e.g. 0.25°) | Derived | Continuous heatmap surface for visual UX |

The **`SpatialInterpolator`** service computes each `GridCell` value at refresh time from the surrounding stations:

- Default algorithm: **Inverse Distance Weighting (IDW)** with `power=2` and a configurable `radius_km` cap. Simple, deterministic, performant.
- Cells outside any station's radius receive `NO_DATA` state (and remain hidden by default — §7.6).
- The grid is recomputed **only when at least one station within a cell's influence radius produces a reading** — not on a global tick.

**Commercial framing (§7.3)**: the customer sees their pinned stations (trust) on top of the interpolated heat surface (analytical value). The two layers are independently togglable in the UI.

---

## 2. Data Simulation (Mocking) Strategy

### 2.1 Goals

- Plausible, time-varying temperatures **per station** (`MeasurementPoint`), independent of the others.
- 60-second update period **without any global tick or shared clock**.
- No external weather API in this phase.
- Generated values must respect the country's climate envelope so the heatmap looks realistic.
- **Grid cells are never mocked directly** — they are always derived by the `SpatialInterpolator` from station readings.

### 2.2 Generation model — bounded random walk + seasonal anchor

Each `MockSensor` produces the next value with:

```
T_new = clamp(
    T_prev + N(μ=0, σ=σ_drift),
    T_climate_floor[country, month],
    T_climate_ceiling[country, month]
)
```

Where:

- `σ_drift` ≈ 0.5–1.0 °C per minute (configurable per sensor type).
- `T_climate_floor` / `T_climate_ceiling` form a **soft envelope** per (country, month) derived from `PAISES.csv` climate categories (e.g. "Mediterráneo" → [10, 28]; "Tropical" → [20, 36]; "Continental/frío" → [-5, 22]).
- The walk lets sensors drift across optimal/warning thresholds, producing meaningful state transitions.

### 2.3 Anomaly injection (feature-flagged — §7.7)

`AnomalyScheduler` is **only loaded** when the environment variable `FEATURE_ANOMALY_INJECTION=true`. In production builds, the class is stripped at build time via the dependency-injection wiring — there is **no code path** that can activate synthetic frost in production.

Available anomalies (when enabled):

- `FROST_WAVE` — forces a 3–8 °C drop sustained 5–15 minutes.
- `HEAT_SPIKE` — forces a 4–10 °C rise sustained 5–20 minutes.
- `SENSOR_OUTAGE` — suspends emissions for N minutes → drives the point into `NO_DATA`.

The build pipeline must include an explicit **assertion in CI** that `AnomalyScheduler` is absent from production artifacts (and a runtime startup guard that crashes the service if `FEATURE_ANOMALY_INJECTION=true` is set while `APP_ENV=production`).

### 2.4 Independence model — no global synchronization

Each `MeasurementPoint` is bound to one `MockSensor`. On point registration:

1. A **per-sensor scheduled task** is registered with a 60 s period.
2. The first execution is **jittered** with a uniform random delay in `[0, 60)` seconds → guarantees sensors do not all tick at the same wall-clock instant.
3. Each tick:
   - generates the new reading via `MockSensor.next()`,
   - delivers it to `MonitoringService.on_reading()`,
   - the service updates the point's last reading (Redis), runs the evaluator, hands the result to `AlertManager`, and triggers a localized `SpatialInterpolator.recompute_neighbors()` for affected grid cells.
4. **No shared mutex, no broadcast, no global clock**. Each sensor only depends on its own previous value.

### 2.5 Lifecycle

```
register_station(lat, lon, crop, country)
        │
        ▼
   create MockSensor(seed=hash(id), climate=PAISES[country])
        │
        ▼
   schedule_recurring(self.tick, period=60s, initial_jitter=U[0,60))
        │
        ▼
   ┌─────── tick() ───────┐
   │  reading = sensor.next()
   │  service.on_reading(point_id, reading)
   │       → cache.update_last(point_id, reading)
   │       → evaluator.evaluate(...) → AlertState
   │       → alert_manager.apply(point, new_state)
   │       → interpolator.recompute_neighbors(point)
   │       → heatmap.snapshot is now consistent
   └──────────────────────┘
```

---

## 3. Architecture & Class Diagram

### 3.1 Architectural style

**Layered + Hexagonal (Ports & Adapters)**:

1. The phenological master is **static reference data**, read-heavy → repository layer over the CSVs.
2. Temperature source must be **swappable** (Mock → OpenWeatherMap / ERA5) → `WeatherDataSource` port.
3. Evaluator + lifecycle logic is pure domain → testable without I/O.
4. Hybrid persistence (PostgreSQL for alerts, Redis for transient readings — §7.4) is hidden behind ports → no domain code knows the storage tech.

### 3.2 Layer map

```
┌───────────────────────────────────────────────────────────────────┐
│ PRESENTATION  (out of scope this phase)                           │
│   Heatmap renderer · Station pins · Alert panel · Dashboard       │
└───────────────────────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────────────────────┐
│ APPLICATION                                                       │
│   MonitoringService · HeatmapService · AlertLifecycleService      │
└───────────────────────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────────────────────┐
│ DOMAIN                                                            │
│   Crop · Country · GrowthStage · PhenologyModel                   │
│   MeasurementPoint · GridCell · TemperatureReading                │
│   ThermalThreshold · ThermalEvaluator · SpatialInterpolator       │
│   AlertState · AlertLifecycleState · Alert · AlertEngine          │
└───────────────────────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────────────────────┐
│ PORTS (interfaces)                                                │
│   WeatherDataSource · PhenologyRepository ·                       │
│   ThermalThresholdRepository · AlertRepository ·                  │
│   ReadingCache · AlertNotificationChannel                         │
└───────────────────────────────────────────────────────────────────┘
┌───────────────────────────────────────────────────────────────────┐
│ ADAPTERS                                                          │
│   MockSensor (impl WeatherDataSource)                             │
│   AnomalyScheduler (feature-flagged — §7.7)                       │
│   CsvPhenologyRepository                                          │
│   PostgresThermalThresholdRepository                              │
│   PostgresAlertRepository                                         │
│   RedisReadingCache (with InMemory fallback for tests)            │
│   IdwInterpolator (impl SpatialInterpolator)                      │
│   NullNotificationChannel (Phase 1)                               │
└───────────────────────────────────────────────────────────────────┘
```

### 3.3 Class Diagram (Mermaid)

```mermaid
classDiagram
    direction LR

    class PhenologyModel {
        <<enumeration>>
        TROPICAL_FRUIT
        VEGETABLE
        BERRY
        DECIDUOUS
    }

    class StageCode {
        <<enumeration>>
        SIEM
        VEG
        FLO
        DES
        PIN
        COS
        INV
        BULBO
        BOTON
        BROT
        PROD
    }

    class AlertState {
        <<enumeration>>
        CRITICAL_LOW
        WARNING_LOW
        OPTIMAL
        WARNING_HIGH
        CRITICAL_HIGH
        NO_DATA
    }

    class AlertLifecycleState {
        <<enumeration>>
        OPEN
        ACKNOWLEDGED
        RESOLVED
        EXPIRED
    }

    class Country {
        +id: int
        +name: str
        +hemisphere: Hemisphere
        +dominant_climate: str
        +climate_envelope(month) Tuple~float,float~
    }

    class Crop {
        +id: int
        +name: str
        +category: str
        +phenology_model: PhenologyModel
        +priority: str
    }

    class GrowthStage {
        +code: StageCode
        +description: str
        +criticality_rank: int
    }

    class PhenologicalRecord {
        +crop: Crop
        +country: Country
        +month: int
        +stages: Set~StageCode~
        +production_relevant: bool
        +is_active() bool
    }

    class ThermalThreshold {
        +phenology_model: PhenologyModel
        +stage: StageCode
        +country_id: int?
        +t_crit_min: float
        +t_opt_min: float
        +t_opt_max: float
        +t_crit_max: float
        +is_override() bool
    }

    class TemperatureReading {
        +timestamp: datetime
        +value_celsius: float
        +source_id: str
    }

    class MeasurementPoint {
        +id: UUID
        +lat: float
        +lon: float
        +crop: Crop
        +country: Country
        +current_state: AlertState
        +last_reading: TemperatureReading
        +last_seen_at: datetime
        +is_active(month) bool
    }

    class GridCell {
        +grid_x: int
        +grid_y: int
        +lat_center: float
        +lon_center: float
        +interpolated_value: float
        +state: AlertState
        +contributing_points: List~UUID~
        +updated_at: datetime
    }

    class SpatialInterpolator {
        <<interface>>
        +recompute_neighbors(point: MeasurementPoint) List~GridCell~
        +recompute_all() List~GridCell~
    }

    class IdwInterpolator {
        +power: int
        +radius_km: float
        +grid_resolution_deg: float
    }

    class WeatherDataSource {
        <<interface>>
        +start_for(point: MeasurementPoint) void
        +stop_for(point_id: UUID) void
    }

    class MockSensor {
        +point_id: UUID
        +seed: int
        +sigma_drift: float
        +last_value: float
        +climate_floor: float
        +climate_ceiling: float
        +next() TemperatureReading
        +schedule(period_s: int, jitter_s: int) void
    }

    class AnomalyScheduler {
        <<feature-flagged>>
        +probability_per_tick: float
        +maybe_emit(sensor: MockSensor) void
    }

    class PhenologyRepository {
        <<interface>>
        +get_stages(crop, country, month) Set~StageCode~
        +list_crops() List~Crop~
        +list_countries() List~Country~
    }

    class CsvPhenologyRepository {
        +master_long_path: Path
        +load() void
    }

    class ThermalThresholdRepository {
        <<interface>>
        +get(model, stage, country_id) ThermalThreshold
    }

    class PostgresThermalThresholdRepository {
        +pool: ConnectionPool
        +cache_ttl_s: int
    }

    class ReadingCache {
        <<interface>>
        +update_last(point_id, reading) void
        +get_last(point_id) TemperatureReading
        +list_active(timeout_s) List~UUID~
    }

    class RedisReadingCache {
        +ttl_s: int
    }

    class ThermalEvaluator {
        +thresholds: ThermalThresholdRepository
        +phenology: PhenologyRepository
        +stages: Map~StageCode, GrowthStage~
        +evaluate(point, reading) AlertState
        +-dominant_stage(stages) StageCode
        +-classify(value, threshold) AlertState
    }

    class Alert {
        +id: UUID
        +point_id: UUID
        +crop_id: int
        +country_id: int
        +climate_state: AlertState
        +lifecycle: AlertLifecycleState
        +dominant_stage: StageCode
        +triggered_temperature: float
        +threshold_snapshot: ThermalThreshold
        +opened_at: datetime
        +acknowledged_at: datetime?
        +acknowledged_by: str?
        +resolved_at: datetime?
        +resolved_by: str?
        +resolution_kind: str?
        +severity: str
    }

    class AlertRepository {
        <<interface>>
        +find_open_for(point_id) Alert?
        +save(alert: Alert) Alert
        +acknowledge(alert_id, user, note) Alert
        +resolve(alert_id, kind, user, note) Alert
        +sweep_expired(now: datetime) List~Alert~
    }

    class PostgresAlertRepository {
        +pool: ConnectionPool
    }

    class AlertEngine {
        +alerts: AlertRepository
        +debounce: Map~UUID, int~
        +auto_resolve_window: int
        +apply(point, new_state) AlertAction
    }

    class AlertLifecycleService {
        +alerts: AlertRepository
        +acknowledge(alert_id, user, note) Alert
        +resolve(alert_id, user, note) Alert
        +list_open(filter) List~Alert~
        +sweep() int
    }

    class HeatmapService {
        +cache: ReadingCache
        +interpolator: SpatialInterpolator
        +points: Map~UUID, MeasurementPoint~
        +snapshot(include_inactive: bool) HeatmapSnapshot
        +snapshot_stations_only() List~MeasurementPoint~
    }

    class HeatmapSnapshot {
        +stations: List~MeasurementPoint~
        +grid: List~GridCell~
        +generated_at: datetime
    }

    class MonitoringService {
        +data_source: WeatherDataSource
        +evaluator: ThermalEvaluator
        +alert_engine: AlertEngine
        +heatmap: HeatmapService
        +cache: ReadingCache
        +register_station(lat, lon, crop, country) MeasurementPoint
        +unregister_station(id) void
        +on_reading(point_id, reading) void
    }

    Crop --> PhenologyModel
    PhenologicalRecord --> Crop
    PhenologicalRecord --> Country
    PhenologicalRecord --> "1..N" StageCode
    GrowthStage --> StageCode
    ThermalThreshold --> PhenologyModel
    ThermalThreshold --> StageCode
    ThermalThreshold ..> Country : optional override
    MeasurementPoint --> Crop
    MeasurementPoint --> Country
    MeasurementPoint --> TemperatureReading
    MeasurementPoint --> AlertState
    GridCell --> AlertState
    IdwInterpolator ..|> SpatialInterpolator
    MockSensor ..|> WeatherDataSource
    MockSensor --> AnomalyScheduler : optional, feature-flagged
    CsvPhenologyRepository ..|> PhenologyRepository
    PostgresThermalThresholdRepository ..|> ThermalThresholdRepository
    PostgresAlertRepository ..|> AlertRepository
    RedisReadingCache ..|> ReadingCache
    ThermalEvaluator --> ThermalThresholdRepository
    ThermalEvaluator --> PhenologyRepository
    AlertEngine --> AlertRepository
    AlertEngine ..> Alert : creates / updates
    AlertLifecycleService --> AlertRepository
    HeatmapService --> ReadingCache
    HeatmapService --> SpatialInterpolator
    HeatmapService ..> HeatmapSnapshot : produces
    MonitoringService --> WeatherDataSource
    MonitoringService --> ThermalEvaluator
    MonitoringService --> AlertEngine
    MonitoringService --> HeatmapService
    MonitoringService --> ReadingCache
    MonitoringService --> "*" MeasurementPoint
```

### 3.4 Class responsibilities & key methods

#### Domain enums
- **`PhenologyModel`** — `tropical_fruit`, `vegetable`, `berry`, `deciduous`. Threshold lookup key.
- **`StageCode`** — mirrors `REGLAS.csv`.
- **`AlertState`** — six-value climatic classification.
- **`AlertLifecycleState`** — `OPEN`, `ACKNOWLEDGED`, `RESOLVED`, `EXPIRED`. The Alert workflow.

#### Domain entities
- **`Crop`** — identity = `id` (FK target). Carries `phenology_model`.
- **`Country`** — identity = `id`. `climate_envelope(month)` feeds the mock generator.
- **`GrowthStage`** — code + description + **`criticality_rank`** (data-driven dominance).
- **`PhenologicalRecord`** — `(crop, country, month) → Set<StageCode>`. Built from `MASTER_LARGO.csv`.
- **`ThermalThreshold`** — 4 temperatures keyed by `(model, stage, country_id?)`. `country_id` nullable → null means global default; not-null means override.
- **`TemperatureReading`** — immutable record.
- **`MeasurementPoint`** — explicit station, lat/lon, owns current `AlertState`. Has `is_active(month)` to support §7.6 visibility filtering.
- **`GridCell`** — derived, never directly sensed; carries `interpolated_value` and `contributing_points`.
- **`Alert`** — **stateful** entity persisted to PostgreSQL. Records climate state at trigger time, full lifecycle timestamps and actors, and a `threshold_snapshot` (frozen at trigger) so a later override edit doesn't rewrite history.

#### Domain services
- **`ThermalEvaluator`** — pure function. `evaluate(point, reading)`: looks up stages, picks `dominant_stage` by `criticality_rank`, asks `ThermalThresholdRepository` for the threshold (override → fallback), classifies the temperature. No side effects.
- **`AlertEngine`** — applies debounce, calls `AlertRepository.find_open_for(point_id)`, decides whether to `OPEN` a new alert, `AUTO_RESOLVE` an existing one, or `NONE`. Returns `AlertAction` so the caller can log/observe.
- **`SpatialInterpolator`** (interface) / **`IdwInterpolator`** — recomputes grid cells in the influence radius of a station that just produced a reading.

#### Ports
- **`WeatherDataSource`** — swappable temperature stream. `MockSensor` today, real provider tomorrow.
- **`PhenologyRepository`** — phenological master access (CSV-backed in Phase 1).
- **`ThermalThresholdRepository`** — global default + per-country override (Postgres-backed).
- **`AlertRepository`** — Postgres-backed CRUD + lifecycle methods + `sweep_expired`.
- **`ReadingCache`** — Redis-backed last-known-value cache; in-memory adapter for tests.
- **`AlertNotificationChannel`** — outbound port for future email/SMS/push fan-out (Null adapter in Phase 1).

#### Adapters
- **`MockSensor`** — only `WeatherDataSource` impl in Phase 1.
- **`AnomalyScheduler`** — feature-flagged; absent in production builds (§7.7).
- **`CsvPhenologyRepository`** — parses the four reference CSVs at boot.
- **`PostgresThermalThresholdRepository`** — implements the override-first lookup with caching.
- **`PostgresAlertRepository`** — implements append-only alert history with lifecycle UPDATE on the latest row.
- **`RedisReadingCache`** — TTL-keyed last reading per point; sweepable for `NO_DATA` detection.
- **`IdwInterpolator`** — IDW with configurable `power` and `radius_km`.

#### Application services
- **`MonitoringService`** — orchestrator. `register_station`, `on_reading`, `unregister_station`.
- **`HeatmapService`** — produces `HeatmapSnapshot(stations, grid, generated_at)`. `snapshot(include_inactive=False)` hides out-of-season points by default (§7.6); `include_inactive=True` returns them for the UI toggle.
- **`AlertLifecycleService`** — operator-facing API surface: `acknowledge`, `resolve`, `list_open`, `sweep`. The sweeper runs on a separate schedule to expire stale `OPEN` alerts and produces MTTA / MTTR fact rows for analytics.

### 3.5 Sequence — one tick end-to-end

```mermaid
sequenceDiagram
    autonumber
    participant SCH as Scheduler (per-sensor)
    participant MS as MockSensor
    participant SVC as MonitoringService
    participant CACHE as ReadingCache (Redis)
    participant EV as ThermalEvaluator
    participant PHR as PhenologyRepository
    participant THR as ThermalThresholdRepository
    participant AE as AlertEngine
    participant AR as AlertRepository (PG)
    participant INT as SpatialInterpolator
    participant HM as HeatmapService

    SCH->>MS: tick()
    MS->>MS: next() inside climate envelope
    MS->>SVC: on_reading(point_id, reading)
    SVC->>CACHE: update_last(point_id, reading)
    SVC->>EV: evaluate(point, reading)
    EV->>PHR: get_stages(crop, country, month)
    PHR-->>EV: {FLO, DES, COS}
    EV->>EV: dominant_stage = FLO (rank 10)
    EV->>THR: get(model, FLO, country_id)
    THR-->>EV: threshold (override if exists, else default)
    EV->>EV: classify(reading.value)
    EV-->>SVC: new_state = CRITICAL_LOW
    SVC->>AE: apply(point, new_state)
    AE->>AR: find_open_for(point_id)
    AR-->>AE: null
    AE->>AR: save(new Alert OPEN)
    AR-->>AE: persisted
    AE-->>SVC: AlertAction.OPENED
    SVC->>INT: recompute_neighbors(point)
    INT-->>SVC: 9 updated GridCells
    SVC->>HM: notify_dirty(cells)
```

---

## 4. Folder Structure (target shape)

```
fenologia/
├── data/
│   └── master/                                  # source-of-truth CSVs
│       ├── MASTER_LARGO.csv
│       ├── PRODUCTOS.csv
│       ├── PAISES.csv
│       └── REGLAS.csv
│
├── db/
│   ├── migrations/                              # schema versioning (Flyway/Alembic)
│   │   ├── 001_thermal_thresholds.sql
│   │   ├── 002_alerts.sql
│   │   ├── 003_alert_audit.sql
│   │   └── 004_growth_stage_criticality.sql
│   └── seeds/
│       ├── thermal_thresholds_global_defaults.sql   # FAO / UC IPM literature
│       └── growth_stage_criticality.sql
│
├── src/
│   ├── domain/
│   │   ├── crop.{py|ts}
│   │   ├── country.{py|ts}
│   │   ├── growth_stage.{py|ts}
│   │   ├── phenological_record.{py|ts}
│   │   ├── thermal_threshold.{py|ts}
│   │   ├── temperature_reading.{py|ts}
│   │   ├── measurement_point.{py|ts}
│   │   ├── grid_cell.{py|ts}
│   │   ├── alert_state.{py|ts}
│   │   ├── alert_lifecycle_state.{py|ts}
│   │   └── alert.{py|ts}
│   │
│   ├── services/
│   │   ├── thermal_evaluator.{py|ts}
│   │   ├── alert_engine.{py|ts}
│   │   ├── alert_lifecycle_service.{py|ts}
│   │   ├── heatmap_service.{py|ts}
│   │   └── spatial_interpolator.{py|ts}
│   │
│   ├── application/
│   │   └── monitoring_service.{py|ts}
│   │
│   ├── ports/
│   │   ├── weather_data_source.{py|ts}
│   │   ├── phenology_repository.{py|ts}
│   │   ├── thermal_threshold_repository.{py|ts}
│   │   ├── alert_repository.{py|ts}
│   │   ├── reading_cache.{py|ts}
│   │   └── alert_notification_channel.{py|ts}
│   │
│   ├── adapters/
│   │   ├── mock/
│   │   │   ├── mock_sensor.{py|ts}
│   │   │   └── anomaly_scheduler.{py|ts}        # excluded from prod build
│   │   ├── csv/
│   │   │   └── csv_phenology_repository.{py|ts}
│   │   ├── postgres/
│   │   │   ├── postgres_thermal_threshold_repo.{py|ts}
│   │   │   └── postgres_alert_repo.{py|ts}
│   │   ├── redis/
│   │   │   └── redis_reading_cache.{py|ts}
│   │   ├── interpolation/
│   │   │   └── idw_interpolator.{py|ts}
│   │   └── notification/
│   │       └── null_notification_channel.{py|ts}
│   │
│   └── config/
│       ├── feature_flags.{py|ts}                # FEATURE_ANOMALY_INJECTION etc.
│       └── env.{py|ts}
│
├── tests/
│   ├── unit/
│   │   ├── thermal_evaluator_dominant_stage_test
│   │   ├── threshold_override_fallback_test
│   │   ├── alert_engine_lifecycle_test
│   │   └── idw_interpolation_test
│   ├── integration/
│   │   ├── end_to_end_tick_test
│   │   └── alert_acknowledge_resolve_test
│   └── ci/
│       └── assert_no_anomaly_scheduler_in_prod_build_test
│
├── ops/
│   ├── docker-compose.yml                       # postgres + redis for local dev
│   └── README.md
│
└── ARCHITECTURE_PLANNING.md
```

---

## 5. Non-functional considerations (design-level)

| Concern | Decision | Rationale |
|---|---|---|
| Concurrency | One scheduled task per sensor + jittered start | No global tick, naturally horizontal |
| Determinism in tests | `MockSensor.seed` injected by caller | Reproducible evaluator + lifecycle tests |
| Persistence — alerts & overrides | PostgreSQL, schema-versioned | Audit trail, override durability, analytics (§7.4) |
| Persistence — last readings | Redis with TTL = 180 s | Fast cache, sweepable; no raw telemetry bottleneck (§7.4) |
| Failure mode — sensor timeout | After `2 × period + grace = 180 s` without update → state forced to `NO_DATA` | Avoids stale "OPTIMAL" cells |
| Failure mode — DB unavailable | `AlertEngine` writes to a **WAL outbox** (local file), replayed on reconnect | Never lose a critical alert because PG flapped |
| Feature flags | `FEATURE_ANOMALY_INJECTION` strictly env-gated + production build assertion | §7.7 |
| Logging | Structured (JSON) at `MonitoringService` and `AlertLifecycleService` boundaries | Traceability for every reading + alert lifecycle event |
| Observability | Counters: `readings_per_minute`, `alerts_opened`, `alerts_auto_resolved`, `alerts_expired`; histograms: `mtta_seconds`, `mttr_seconds`, `tick_latency_ms` | SLO foundation + commercial KPIs |
| Interpolation cost | IDW recomputed only for cells within `radius_km` of the updated station | Bounded blast radius per reading |

---

## 6. Out-of-scope (parked for later phases)

- Real weather provider integration (port already exists; just write an adapter).
- Forecasting (current design evaluates "now"; predictive alerts are a separate service).
- Authentication, multi-tenancy, RBAC (Alert.acknowledged_by is a free string in Phase 1).
- Time-series persistence of raw readings (TimescaleDB/InfluxDB) — only last-known is cached.
- Frontend technology choice and visual design system.
- Notification fan-out (email/SMS/push) — `AlertNotificationChannel` port is in place; `NullNotificationChannel` ships in Phase 1.

---

## 7. Resolved Decisions & Architectural Impact

All seven open questions resolved by product/business. Each decision below is recorded with its **rationale**, its **architectural impact**, and the **risks/mitigations** carried forward.

### 7.1 Threshold source — global default + per-country override hierarchy

> *"Global default hierarchy with per-country overrides (country_id). Launching with static FAO/UC IPM literature as a fallback ensures immediate worldwide readiness, while the database structure is pre-built to support localized agronomic calibrations or microclimates without requiring future code rewrites or schema overhauls."*

**Impact**:
- `ThermalThreshold.country_id` is **nullable** (null = global default).
- `ThermalThresholdRepository.get(model, stage, country_id)` performs override-first lookup with fallback.
- Phase 1 seed (`db/seeds/thermal_thresholds_global_defaults.sql`) carries ~44 rows from FAO / UC IPM literature.
- Override rows can be inserted at any time via admin tooling — no schema migration required.

**Risks / mitigations**:
- Mass override edits at runtime could change classification mid-flight. Mitigation: `Alert.threshold_snapshot` freezes the threshold at trigger time so history is never rewritten.

### 7.2 Multi-stage overlap — criticality weighting

> *"Criticality weighting where highly sensitive, irreversible stages like flowering (FLO) always dictate the active threshold limits during an overlap. Blind mathematical intersection is an agronomic risk that could average out safety ranges, failing to trigger critical frost or heat alerts when a crop is at its most vulnerable biological state."*

**Impact**:
- `GrowthStage.criticality_rank` is a first-class data attribute (table seed in §1.3).
- `ThermalEvaluator.dominant_stage(stages)` picks the highest-ranked active stage; the threshold lookup is performed against that single stage.
- The previously documented `ThermalThreshold.intersect()` operation is **removed** from the design.

**Risks / mitigations**:
- Wrong ranks ⇒ wrong alerts. Mitigation: ranks are data, editable by agronomists without redeploy, and changes are audit-logged.

### 7.3 Spatial granularity — explicit stations on an interpolated grid

> *"Explicit station pins displayed on top of a continuous interpolated grid. Selling only physical station data limits software value to basic reporting, whereas an abstract grid can spark accuracy distrust; combining both allows you to sell a premium regional heat map while giving users the visual reassurance of anchoring data against their actual physical field sensors."*

**Impact**:
- Two domain entities: `MeasurementPoint` (station, authoritative) and `GridCell` (derived, visual).
- New port `SpatialInterpolator` with `IdwInterpolator` as the Phase 1 adapter (IDW, power=2, configurable radius).
- `HeatmapSnapshot` always returns **both layers**; the frontend can toggle them independently.
- Interpolation is **event-driven** (recomputed only for cells affected by an incoming reading), not on a global timer.

**Risks / mitigations**:
- Sparse station coverage ⇒ wide unreliable interpolation. Mitigation: cells outside any station's `radius_km` are flagged `NO_DATA` and hidden by default (§7.6).

### 7.4 Persistence — hybrid PostgreSQL + Redis from day one

> *"A hybrid persistence model is necessary from day one, storing the critical alert history and audit logs in PostgreSQL while keeping transient real-time grid readings in-memory or in Redis. Launching Phase 1 as pure in-memory destroys analytical product value because users lose their historical crisis logs upon any server restart, yet saving raw telemetry is an unnecessary early-stage database bottleneck."*

**Impact**:
- New ports: `AlertRepository` (Postgres) and `ReadingCache` (Redis). Existing `ThermalThresholdRepository` also moves to Postgres.
- Schema migrations folder (`db/migrations/`) is now in scope from day one.
- `AlertEngine` writes to a local **outbox file** when Postgres is unreachable, replayed on reconnect — alerts are never dropped.
- Raw telemetry is intentionally **not** persisted in Phase 1. Time-series storage (TimescaleDB) is a Phase-2 decision.

**Risks / mitigations**:
- Two storage tiers ⇒ more ops surface. Mitigation: both backed by managed services in production; `InMemory*` adapters for local dev and tests keep the laptop-friendly path open.

### 7.5 Alert lifecycle — stateful workflow with full audit

> *"Alerts must be treated as stateful entities with a full acknowledgment and automatic resolution workflow (OPEN → ACKNOWLEDGED → RESOLVED). A fire-and-forget event stream quickly turns into operational noise that users will mute, while a stateful workflow upgrades the platform into an essential crop-management tool that tracks team reaction times and operational accountability during weather emergencies."*

**Impact**:
- `Alert` becomes a stateful entity persisted in PostgreSQL with `AlertLifecycleState`, actor fields (`acknowledged_by`, `resolved_by`), timestamps, and `resolution_kind` (`AUTO` | `MANUAL`).
- New service `AlertLifecycleService` exposes operator actions and runs the SLA sweeper (`OPEN > SLA` → `EXPIRED`).
- Auto-resolution kicks in after 3 consecutive `OPTIMAL` readings.
- New port `AlertNotificationChannel` (NullChannel in Phase 1) reserved for future fan-out — built now so we don't pay refactor cost later.
- Commercial deliverables: MTTA and MTTR are first-class metrics in the observability suite.

**Risks / mitigations**:
- Re-notification fatigue. Mitigation: notifications fire only on `OPEN` and on lifecycle transitions, never on repeated readings in the same state.

### 7.6 Out-of-season UX — hidden by default with toggle

> *"The dashboard should hide out-of-season points by default but provide a simple toggle interface to reveal inactive zones. Littering the customer's main map with grey NO_DATA indicators creates cognitive fatigue and gives the false impression of sensor failure, whereas a clean, focused UI directs immediate operational attention only to fields with active biological risks."*

**Impact**:
- `MeasurementPoint.is_active(month)` returns `false` when `PhenologicalRecord.stages` is empty.
- `HeatmapService.snapshot(include_inactive: bool = False)` accepts an explicit flag.
- Frontend default = active-only; toggle exposes inactive points with a distinct visual treatment (so the user knows they're intentionally dormant, not malfunctioning).

**Risks / mitigations**:
- Real sensor failures could be confused with dormancy. Mitigation: dormancy is derived from phenological data (deterministic), sensor failure is derived from `last_seen_at` timeout — they are different conditions and carry different visual treatments.

### 7.7 Anomaly injection — strictly feature-flagged, stripped from production

> *"The AnomalyScheduler must be strictly isolated via environment variables and stripped from production builds using feature flags (FEATURE_ANOMALY_INJECTION=false). While artificial anomalies are an invaluable tool for sales teams to demonstrate climate crises in real time, leaving simulation scripts un-segregated in a live environment poses an unacceptable reputational risk of triggering false crop-loss panic among real paying clients."*

**Impact**:
- `AnomalyScheduler` lives in `src/adapters/mock/` and is wired up by the DI container **only** when `FEATURE_ANOMALY_INJECTION=true`.
- CI assertion `tests/ci/assert_no_anomaly_scheduler_in_prod_build_test` fails the build if the class survives a production bundle.
- Runtime startup guard: service refuses to boot when `APP_ENV=production` and `FEATURE_ANOMALY_INJECTION=true` simultaneously.
- Demo / sales environments enable the flag explicitly via their own deployment config; production environments cannot.

**Risks / mitigations**:
- Misconfigured staging environment leaking demo anomalies. Mitigation: any non-prod environment that enables anomalies must show a persistent UI banner (`DEMO MODE — synthetic data may be injected`) — the banner is rendered server-side and cannot be disabled by the client.

---

## 8. Next steps (post-freeze)

1. **Threshold seed file**: agronomist + dev pair to produce `thermal_thresholds_global_defaults.sql` with FAO / UC IPM literature values for the 44 (model × stage) combinations.
2. **Schema migrations**: write the four migrations listed in §4 against the chosen backend (Python/Alembic or Node/Knex — pending stack confirmation).
3. **Domain skeleton**: implement enums, value objects, and pure-domain services first (`ThermalEvaluator`, `AlertEngine`) — no I/O, ~70 % of business logic, fully unit-testable.
4. **Adapters**: `MockSensor`, `CsvPhenologyRepository`, `RedisReadingCache`, `PostgresAlertRepository`, `IdwInterpolator`.
5. **MonitoringService wiring + integration test** simulating 50 stations across 5 countries for 10 minutes.
6. **Hand-off package** for frontend team: API contract derived from `HeatmapService.snapshot()` and `AlertLifecycleService` operator endpoints.

Design is **frozen** at v1.0. Subsequent changes require an Architecture Decision Record (ADR) and a re-review.
