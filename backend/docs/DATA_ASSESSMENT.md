# Data assessment — Bulacan Public Hospitals and LGU Population

Assessment date: 2026-12-05  
Workbook: `datatsets/Bulacan_Public_Hospitals_and_Population.xlsx`  
Size: 10,044 bytes  
Source note in workbook: “Source: Bulacan Healthcare Facilities & 2024 Philippine Statistics Authority (PSA) Census”

## 1. Workbook structure

| Worksheet | Header row | Data rows | Columns | Notes |
| --- | ---: | ---: | ---: | --- |
| `Public Hospitals` | 4 | 15 | 5 | Includes a merged title row, a source note, and one total row. |
| `LGU Population Summary` | 4 | 14 | 4 | Includes one total row. Two columns are completely empty. |

Columns found:

### `Public Hospitals`

| Column | Inferred type | Missing values | Unique values |
| --- | --- | ---: | ---: |
| `Hospital Name` | Text | 0 | 15 |
| `Classification` | Text | 0 | 9 |
| `City / Municipality` | Text | 0 | 14 |
| `Address` | Text | 0 | 15 |
| `2024 PSA Population` | Integer | 0 | 14 |

### `LGU Population Summary`

| Column | Inferred type | Missing values | Unique values |
| --- | --- | ---: | ---: |
| `City / Municipality` | Text | 0 | 14 |
| `2024 PSA Population` | Integer | 0 | 14 |
| `Public Hospital Count` | Empty | 14 | 0 |
| `Population per Public Hospital` | Empty | 14 | 0 |

## 2. Key totals

- **14 city/municipality population records**
- **15 public hospital directory rows**
- **2,705,238 total population** across the 14 represented LGUs
- **15 public hospitals**, all linked to one of the 14 LGUs
- **0 duplicate hospital rows** and **0 duplicate LGU rows**
- **0 missing population values** in the usable data rows
- **2 empty precomputed columns** (`Public Hospital Count`, `Population per Public Hospital`)

The population value is repeated on every hospital row. It is **not** a facility-level
population and must never be summed across hospital rows. The backend deduplicates population
by LGU and uses the dedicated LGU population sheet as the authoritative population table.

## 3. Geographic coverage

The workbook identifies:

- Province: **Bulacan**
- Cities/municipalities: **14**
- Barangay: **not available**

The 14 LGUs represented are Malolos, San Jose del Monte, Baliwag, Santa Maria, San Miguel,
Bocaue, Norzagaray, Hagonoy, San Ildefonso, Calumpit, Plaridel, Guiguinto, Bulakan, and
Bustos.

This is **not proof that the workbook covers every LGU or every health facility in Bulacan**.
It contains only LGUs that appear in its population summary and only the public hospitals
listed in its directory.

No latitude, longitude, boundary polygon, road network, or travel-time field is present.
Street addresses cannot be converted to authoritative map coordinates without a verified
geocoding source.

## 4. Facility information

All 15 records are **public hospitals**. The classification column mixes ownership and service
wording, for example:

- Provincial Government Tertiary Hospital (24/7)
- Provincial Extension Hospital (24/7)
- Provincial District Hospital
- Municipal Government Hospital
- City Government Hospital
- National Government / DOH Hospital (24/7)
- Provincial Government Infirmary / BMC Annex (24/7)
- Municipal Government Infirmary / Hospital (24/7)

The backend derives an ownership level from that text but does **not** infer services, beds,
staff, or capacity from the label.

Facility distribution:

| LGU | Public hospitals |
| --- | ---: |
| City of Malolos | 2 |
| All other 13 represented LGUs | 1 each |

## 5. Data quality observations

1. **Total rows must be excluded.** Both worksheets end with a total/summary row. They are
   skipped so they do not become LGUs or hospitals.
2. **Population is repeated on hospital rows.** Deduplication is required.
3. **Two derived columns are blank.** `Public Hospital Count` and
   `Population per Public Hospital` are empty. The backend recalculates both from the
   hospital directory.
4. **Baliwag/Baliuag spelling differs.** The LGU is `City of Baliwag` while one hospital is
   named `Baliuag District Hospital`. The municipality column is consistent, so linkage is
   unaffected. The hospital name is preserved as supplied.
5. **No unique official facility identifiers** are supplied. The backend creates stable
   slugs from the hospital names for API use; these are not official facility IDs.
6. **No barangay field** appears anywhere in the workbook, even though some addresses mention
   a barangay. Address text is not a reliable substitute for a barangay identifier.
7. **No capacity, workforce, service, bed, or utilization fields** are present.
8. **No private hospitals, rural health units, health centers, or community health facilities**
   are included.
9. **Coverage is partial and should be described as such.** The workbook does not contain a
   completeness statement for LGUs or facilities.

## 6. Indicators supported by the data

The backend can calculate:

- Population totals and population shares by city/municipality
- Public hospital counts by LGU
- Residents per public hospital
- Public hospitals per 10,000 residents
- Facility gaps against a configurable residents-per-hospital benchmark
- Relative priority ranking using supported indicators
- Hypothetical add/remove public hospital count scenarios
- Source coverage and data-quality reporting

## 7. Indicators that cannot be calculated honestly

- Barangay-level underserved-community identification
- Facility or community map markers
- Boundary polygons
- Travel time, distance, or catchment accessibility
- Bed capacity, bed occupancy, workforce, staffing, services, or utilization
- Expansion, staffing, or bed scenarios
- Private-sector or primary-care coverage
- Health outcomes, disease burden, or medical diagnoses

The API returns these as unavailable with explicit missing-field reasons rather than inventing
values.

## 8. Implementation decisions

- The smallest analysis unit is the **city/municipality**, because the workbook has no
  barangay records.
- Population comes from `LGU Population Summary`, not from summing hospital rows.
- Facility counts come from `Public Hospitals`, not from the blank precomputed column.
- The default `100,000 residents per public hospital` benchmark is a **configurable planning
  assumption**, not an official DOH standard.
- No coordinates are generated from addresses.
- All API responses carry dataset version, source metadata, capability flags, and limitations.
