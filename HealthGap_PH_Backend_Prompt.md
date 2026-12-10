# HEALTHGAP PH — BULACAN BACKEND DEVELOPMENT

## CONTEXT

HealthGap PH is a web-based Decision Support System designed to help government officials and LGUs identify underserved communities and prioritize public healthcare investments in Bulacan, Philippines.

The project already has:

- An existing React + TypeScript frontend.
- An existing Excel workbook (.xlsx) containing the project's dataset its the Bulacan_Public_Hospitals_and_Population.xlsx.

**The existing Excel workbook is the primary data source for the entire backend.**

Do not create a replacement dataset, generate fictional records, or assume the workbook contains particular sheets or columns.

## OBJECTIVE

Develop a Python backend that directly reads, processes, analyzes, and serves the data from my existing Excel workbook.

Use Pandas as the primary data processing library and FastAPI to connect the backend to the existing React frontend.

The backend must use the actual information contained in my Excel file to calculate healthcare indicators and support HealthGap PH's decision-support features.

## 1. EXCEL DATASET INTEGRATION

Before writing the backend calculations, inspect the actual Excel workbook.

Perform the following:

1. Identify all worksheets.
2. Inspect every worksheet's column names.
3. Determine the data types of each column.
4. Identify the available geographic information.
5. Identify available population and healthcare facility information.
6. Detect missing values and duplicate records.
7. Identify inconsistent names, formats, and geographic identifiers.
8. Determine which healthcare calculations are supported by the existing data.
9. Identify information that is missing and cannot currently be calculated.

Create an initial data assessment describing the workbook's structure and capabilities.

Use the existing Excel workbook directly.

Do not replace its contents with sample data.

Do not rename or restructure the original workbook.

## 2. DATA PROCESSING WITH PANDAS

Use Pandas and OpenPyXL to read and process the Excel workbook.

Requirements:

- Load the actual Excel worksheets.
- Preserve the original source data.
- Create cleaned DataFrames for analysis.
- Standardize data formats when necessary.
- Validate records before calculations.
- Handle missing values appropriately.
- Detect duplicate records.
- Keep track of data sources and reporting years.
- Allow the workbook to be reloaded when its contents are updated.

Avoid hardcoding assumed column names. Map the actual workbook columns to the internal data model after inspecting them.

## 3. BULACAN GEOGRAPHIC ANALYSIS

Limit the system to Bulacan, Philippines.

Organize geographic records using the available administrative information:

Province → City/Municipality → Barangay

Use PSGC identifiers when available. If they are missing, identify whether reliable geographic matching is possible using the existing names and other fields.

Do not invent missing barangays, population values, or geographic coordinates.

## 4. HEALTHCARE CALCULATIONS

Implement only calculations supported by the actual Excel data.

Potential calculations include:

### Population

- Total population.
- Population per barangay.
- Population per municipality.
- Population distribution.

### Healthcare Facilities

- Total facilities.
- Facilities per barangay.
- Facilities per municipality.
- Facilities by type.
- Population per facility.
- Facilities per 10,000 residents.

### Accessibility

Only when geographic coordinates or suitable geographic reference data are available:

- Distance to nearest healthcare facility.
- Barangays outside a configurable proximity threshold.
- Population outside the proximity threshold.
- Accessibility percentage.

### Healthcare Resources

Only when the required columns exist:

- Population per doctor.
- Population per nurse.
- Population per midwife.
- Healthcare personnel per 10,000 residents.
- Available beds per 1,000 residents.

### Healthcare Gap Analysis

- Existing facilities versus a configurable planning benchmark.
- Estimated facility gap.
- Potentially underserved communities.

Do not calculate indicators when their required data is unavailable. Explain which data is missing.

## 5. PRIORITY RANKING

Develop an explainable community priority-ranking system using the indicators supported by the Excel dataset.

Requirements:

- Normalize available indicators.
- Use configurable weights.
- Calculate priority scores.
- Classify communities into Critical, High, Moderate, and Low.
- Show the contribution of each indicator.
- Explain why each barangay receives its ranking.

Do not include unsupported indicators in the scoring formula.

If important data is missing, clearly identify the limitation and adjust the scoring methodology transparently.

## 6. INTERACTIVE MAP

Use Leaflet + React Leaflet for the existing frontend.

Use the actual geographic information from the Excel workbook whenever it contains usable coordinates or geographic identifiers.

If the workbook does not contain coordinates or boundaries, identify the missing geographic data and request or integrate a verified external boundary dataset as a separate geographic reference.

The map should support:

- Healthcare facility markers.
- Barangay boundaries.
- Municipality filtering.
- Facility type filtering.
- Barangay priority coloring.
- Facility information popups.
- Barangay population and healthcare statistics.

Use GeoPandas and Shapely for geographic processing where appropriate.

Do not fabricate facility coordinates or barangay boundaries.

## 7. BACKEND TECHNOLOGY

- Python
- FastAPI
- Pandas
- NumPy
- OpenPyXL
- GeoPandas
- Shapely
- Pydantic
- Uvicorn

Use REST APIs to connect the backend to the existing React frontend.

## 8. API ENDPOINTS

Create endpoints based on the actual data available:

- GET /api/dashboard/overview
- GET /api/communities
- GET /api/facilities
- GET /api/analysis/population
- GET /api/analysis/gaps
- GET /api/analysis/accessibility
- GET /api/priority/rankings
- GET /api/map/boundaries
- GET /api/map/facilities
- POST /api/scenarios/compare
- GET /api/data/summary
- GET /api/data/validation-report

Do not expose endpoints that cannot be supported by the available data without clearly indicating their limitations.

## 9. SCENARIO PLANNING

Allow hypothetical simulations such as:

- Adding a healthcare facility.
- Expanding an existing facility.
- Increasing healthcare personnel.
- Increasing available beds.

Use the actual Excel data as the baseline.

Clearly distinguish simulated values from original dataset values.

Never modify the original Excel workbook when performing simulations.

## 10. DEVELOPMENT WORKFLOW

Follow this order:

PHASE 1 — INSPECT MY EXCEL WORKBOOK

Analyze the actual workbook and report its worksheets, columns, available information, and limitations.

PHASE 2 — DESIGN THE DATA PROCESSING

Create the Pandas data-loading and cleaning modules based on the actual workbook structure.

PHASE 3 — IMPLEMENT CALCULATIONS

Implement healthcare indicators that can genuinely be calculated using the available data.

PHASE 4 — GEOGRAPHIC INTEGRATION

Connect verified Bulacan geographic boundaries and coordinates where necessary.

PHASE 5 — BUILD THE API

Create FastAPI endpoints that provide processed information to the existing React frontend.

PHASE 6 — CONNECT THE FRONTEND

Integrate the existing dashboard, analysis pages, priority ranking, scenario planning, and Leaflet map.

PHASE 7 — TEST AND VALIDATE

Verify that calculations match the Excel source data and that API responses are accurate.

## 11. STRICT REQUIREMENTS

- My existing Excel workbook is the primary source of truth.
- Do not replace it with mock data.
- Do not assume its worksheet names or column names.
- Do not invent population statistics.
- Do not invent healthcare facilities.
- Do not invent coordinates or geographic boundaries.
- Do not calculate indicators without the required data.
- Do not silently discard invalid or incomplete records.
- Preserve the original workbook.
- Make calculations traceable to the source data.
- Keep the backend modular and maintainable.
- Integrate with the existing frontend instead of rebuilding it unnecessarily.

**FIRST ACTION: Inspect my actual Excel workbook and provide a data assessment before implementing the backend.**
