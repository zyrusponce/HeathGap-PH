# HealthGap PH Backend

FastAPI + Pandas backend built directly from the existing workbook:

`../datatsets/Bulacan_Public_Hospitals_and_Population.xlsx`

The API loads the workbook, cleans and validates it, calculates only indicators that the
workbook supports, and returns explicit capability flags for missing fields. It does not
generate replacement records, fictional coordinates, or unsupported clinical claims.

See [`docs/DATA_ASSESSMENT.md`](docs/DATA_ASSESSMENT.md) for the full data assessment.

## Dataset at a glance

- 2 worksheets: `Public Hospitals`, `LGU Population Summary`
- 14 city/municipality population records
- 15 public hospital directory rows
- 2,705,238 total population across the represented LGUs
- No barangay records
- No coordinates, boundary geometry, road network, or travel times in the workbook
  itself; hospital coordinates and LGU bounding boxes come from the supplemental
  `app/data/geospatial.py` reference
- No beds, workforce, services, capacity, or utilization
- No private hospitals or primary-care facilities

## Requirements

- Python 3.11+
- [uv](https://docs.astral.sh/uv/)

## Setup and run

```powershell
cd C:\DSS\backend
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

Open:

- Swagger UI: <http://localhost:8000/docs>
- Health: <http://localhost:8000/api/health>
- Dataset summary: <http://localhost:8000/api/data/summary>

The default workbook path resolves to `../datatsets/Bulacan_Public_Hospitals_and_Population.xlsx`.
Override it with an environment variable or a `.env` file:

```powershell
$env:HEALTHGAP_WORKBOOK_PATH = "C:\DSS\datatsets\Bulacan_Public_Hospitals_and_Population.xlsx"
uv run uvicorn app.main:app --reload --port 8000
```

Configuration variables are documented in [`.env.example`](.env.example).

## Tests

```powershell
cd C:\DSS\backend
uv run pytest
```

The test suite verifies workbook discovery, row cleaning, totals, API contracts, ranking math,
scenario behavior, unavailable-capability responses, and that the source workbook is not mutated.

## Endpoints

All endpoints are under `/api`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service and workbook status |
| GET | `/api/data/summary` | Dataset summary, capabilities, limitations |
| GET | `/api/data/validation-report` | Sheets, columns, nulls, duplicates, issues |
| POST | `/api/data/reload` | Re-read the workbook and report whether its hash changed |
| GET | `/api/dashboard/overview` | Province totals, gap summary, priority summary, LGU rows |
| GET | `/api/communities` | LGU-level population and facility indicators |
| GET | `/api/facilities` | Public hospital directory with source row references |
| GET | `/api/analysis/population` | Population distribution and concentration |
| GET | `/api/analysis/gaps` | Facility gaps against a configurable benchmark |
| GET | `/api/analysis/accessibility` | Explicitly unavailable; lists missing geospatial inputs |
| GET | `/api/priority/rankings` | Configurable relative LGU priority ranking |
| POST | `/api/scenarios/compare` | Compare baseline vs. hypothetical facility counts |
| GET | `/api/map/boundaries` | 14 LGU bounding-box features with population and hospital counts |
| GET | `/api/map/facilities` | Facility rows with `[lat, lng]` coordinates and `mappable: true` |

Useful query parameters:

- `population_per_facility_benchmark` on `/api/analysis/gaps` and `/api/priority/rankings`
- `weight_population_per_hospital`, `weight_facility_gap`, `weight_zero_facility`
- `critical_threshold`, `high_threshold`, `moderate_threshold`
- `search`, `type` on `/api/communities`
- `search`, `municipality`, `classification`, `ownership_level`, `is_24_7` on `/api/facilities`

Example:

```powershell
Invoke-RestMethod "http://localhost:8000/api/analysis/gaps?population_per_facility_benchmark=150000"
Invoke-RestMethod "http://localhost:8000/api/priority/rankings?weight_population_per_hospital=0.6&weight_facility_gap=0.3&weight_zero_facility=0.1"
```

## Calculation rules

### Population

- Population comes from the `LGU Population Summary` worksheet.
- The population repeated on hospital rows is validated but never summed.
- Total population is the sum of unique LGU populations.

### Facility counts

- Public hospital count per LGU comes from the hospital directory.
- The blank precomputed `Public Hospital Count` column is ignored.
- Residents per public hospital = LGU population ÷ LGU public hospital count.
- Public hospitals per 10,000 residents = count ÷ population × 10,000.

### Gap analysis

```
required_facilities = ceiling(population ÷ residents-per-hospital benchmark)
facility_gap = max(required_facilities − existing_public_hospitals, 0)
gap_ratio = facility_gap ÷ required_facilities
```

`additional_residents_above_benchmark` is:

```
max(population − existing_public_hospitals × benchmark, 0)
```

The default benchmark is **100,000 residents per public hospital**. It is a configurable
planning assumption, not an official DOH standard.

### Priority ranking

Public hospitals only. For each LGU:

```
population_per_hospital = population ÷ max(public_hospitals, 1)
facility_gap = max(0, population ÷ benchmark − public_hospitals)
zero_facility = 1 if public_hospitals = 0 else 0
```

Default normalized weights:

- Population per public hospital: 50%
- Facility gap: 30%
- Zero-facility flag: 20%

Normalization (min-max across the evaluated LGUs):

- Population per public hospital: (value − minimum) ÷ (maximum − minimum) × 100
- Facility gap: (value − minimum) ÷ (maximum − minimum) × 100
- Zero-facility flag: already 0 or 100, so it is not normalized

If an indicator has the same value in every LGU, its normalized value is 0.

Default thresholds:

- Critical: score ≥ 75
- High: score ≥ 50
- Moderate: score ≥ 25
- Low: below 25

Weights and thresholds are returned with every ranking so a result can be reproduced. The
ranking is relative to the 14 LGUs in the workbook, not a province-wide official ranking.

### Scenarios

Supported:

- Add a hypothetical public hospital count
- Remove a public hospital count

Unsupported and returned with `supported: false`, a reason, and missing fields:

- Expand an existing facility
- Add personnel
- Add beds

A scenario changes facility counts only. It does not estimate beds, staff, services, demand,
or travel time.

## Response metadata

Every substantive response includes:

- Workbook file name, SHA-256, size, modification time, load time
- Worksheet names and source title/note
- LGU count, public hospital count, total population
- Capability flags with reasons
- Dataset limitations
- Applied benchmark, when relevant

This makes it possible for the frontend to label data honestly instead of presenting an
unavailable indicator as zero.

## Frontend connection

CORS defaults to the Vite development origins:

```
http://localhost:5173
http://127.0.0.1:5173
```

The existing React frontend was built around a fictional barangay/capacity/coordinate model.
The Bulacan workbook does not contain those fields. Automatically replacing the frontend's
synthetic records with this dataset would therefore require either fabricating missing values
or redesigning those screens around LGU-level hospital counts. The backend intentionally does
neither.

The frontend can consume this API safely for:

- Data-source status and validation reporting
- LGU population and public hospital summaries
- Facility directory rows, including the supplied WGS84 map coordinates
- Benchmark and scenario comparisons

Data Sources now reads `/api/data/summary` and `/api/data/validation-report` for its backend
status panel. When the API is not running, the page shows an offline state rather than an error.

## Project layout

```
backend/
  app/
    api/            FastAPI routers and dependencies
    data/           Workbook loader, cleaning, quality checks, cache
    services/       Analytics, priority, scenarios, assessment
    config.py       Environment-backed settings
    main.py         FastAPI application
    models.py       Pydantic request/response models
  docs/
    DATA_ASSESSMENT.md
  tests/
  pyproject.toml
```

## Limitations

This backend is a decision-support prototype, not an official DOH, PSA, or LGU system. The
workbook is the only data source. Verify population figures, facility listings, and any
planning benchmark against authoritative sources before using results for real decisions.
