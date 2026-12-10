from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Iterable, Literal

import pandas as pd

PROVINCE = "Bulacan"

HEADER_ALIASES: dict[str, set[str]] = {
    "hospital_name": {
        "hospital_name",
        "hospital",
        "name_of_hospital",
        "facility_name",
        "name",
    },
    "classification": {
        "classification",
        "hospital_classification",
        "facility_classification",
        "facility_type",
        "type",
        "category",
    },
    "municipality": {
        "city_municipality",
        "municipality",
        "city",
        "lgu",
        "city_or_municipality",
        "municipality_city",
    },
    "address": {
        "address",
        "location",
        "street_address",
        "hospital_address",
        "complete_address",
    },
    "population": {
        "2024_psa_population",
        "psa_population",
        "population",
        "population_2024",
        "2024_population",
        "population_psa_2024",
    },
    "public_hospital_count": {
        "public_hospital_count",
        "hospital_count",
        "facility_count",
        "facilities",
    },
    "population_per_public_hospital": {
        "population_per_public_hospital",
        "population_per_hospital",
        "pop_per_hospital",
        "population_per_facility",
    },
}

TOTAL_ROW_PATTERN = re.compile(r"^\s*total\b", re.IGNORECASE)


class WorkbookLoadError(RuntimeError):
    """Raised when the workbook cannot be interpreted safely."""


@dataclass(frozen=True)
class QualityIssue:
    severity: Literal["info", "warning", "error"]
    code: str
    message: str
    sheet: str | None = None
    row: int | None = None
    field: str | None = None
    value: str | None = None


@dataclass
class ColumnProfileData:
    name: str
    normalized_name: str
    mapped_to: str | None
    inferred_type: str
    non_null: int
    null_count: int
    unique_count: int
    sample_values: list[str]


@dataclass
class SheetStats:
    name: str
    role: str
    header_row: int
    title: str | None
    source_note: str | None
    total_sheet_rows: int
    data_rows: int
    blank_rows: int
    total_rows_skipped: int
    duplicate_row_count: int
    columns: list[ColumnProfileData]
    mapping: dict[str, str]


@dataclass
class LoadedDataset:
    path: Path
    sha256: str
    size_bytes: int
    modified_at: datetime
    loaded_at: datetime
    worksheets: list[str]
    source_title: str | None
    source_note: str | None
    lgus: pd.DataFrame
    facilities: pd.DataFrame
    sheets: list[SheetStats]
    issues: list[QualityIssue] = field(default_factory=list)

    @property
    def total_population(self) -> int:
        return int(self.lgus["population"].sum()) if not self.lgus.empty else 0

    @property
    def public_hospital_count(self) -> int:
        return int(len(self.facilities))


# ---------------------------------------------------------------------------
# Text and number helpers
# ---------------------------------------------------------------------------


def clean_text(value: Any) -> str | None:
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass

    text = str(value).replace("\u00a0", " ")
    text = unicodedata.normalize("NFKC", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text or None


def normalize_header(value: Any) -> str:
    text = clean_text(value)
    if not text:
        return ""
    text = text.lower()
    text = re.sub(r"[^a-z0-9]+", "_", text)
    return text.strip("_")


def normalize_lgu_key(value: Any) -> str:
    text = clean_text(value)
    if not text:
        return ""
    text = re.sub(r"^(city|municipality)\s+of\s+", "", text, flags=re.IGNORECASE)
    text = re.sub(r"\b(city|municipality)\b", "", text, flags=re.IGNORECASE)
    text = re.sub(r"[^a-z0-9]+", " ", text.lower())
    return re.sub(r"\s+", " ", text).strip()


def slugify(value: Any) -> str:
    text = clean_text(value) or ""
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def parse_number(value: Any) -> float | None:
    if value is None:
        return None
    try:
        if pd.isna(value):
            return None
    except (TypeError, ValueError):
        pass
    if isinstance(value, (int, float)):
        number = float(value)
        return number if pd.notna(number) else None

    text = clean_text(value)
    if not text:
        return None
    text = text.replace(",", "").replace(" ", "")
    try:
        return float(text)
    except ValueError:
        return None


def _truncate(value: Any, limit: int = 200) -> str | None:
    text = clean_text(value)
    if text is None:
        return None
    return text if len(text) <= limit else text[: limit - 1] + "…"


def _infer_readable_type(series: pd.Series) -> str:
    try:
        kind = pd.api.types.infer_dtype(series, skipna=True)
    except Exception:  # pragma: no cover - defensive for unusual workbook cells
        return "mixed"
    if kind in {"integer", "mixed-integer", "mixed-integer-float"}:
        return "integer" if kind == "integer" else "number"
    if kind in {"floating", "decimal"}:
        return "number"
    if kind in {"string", "unicode"}:
        return "text"
    if kind == "empty":
        return "empty"
    if kind == "boolean":
        return "boolean"
    if kind in {"datetime", "date", "time"}:
        return "datetime"
    return "mixed"


# ---------------------------------------------------------------------------
# Workbook structure detection
# ---------------------------------------------------------------------------


def _normalise_header_row(row: pd.Series) -> tuple[int, dict[str, str], dict[str, int]]:
    matched_by_field: dict[str, str] = {}
    matched_position: dict[str, int] = {}
    non_empty = 0

    for position, value in enumerate(row.tolist()):
        text = clean_text(value)
        if text:
            non_empty += 1
        normalized = normalize_header(value)
        if not normalized:
            continue
        for field_name, aliases in HEADER_ALIASES.items():
            if normalized in aliases and field_name not in matched_by_field:
                matched_by_field[field_name] = text or normalized
                matched_position[field_name] = position
                break

    return non_empty, matched_by_field, matched_position


def detect_header_row(raw: pd.DataFrame) -> tuple[int, dict[str, str], int] | None:
    best: tuple[int, int, dict[str, str]] | None = None
    limit = min(len(raw), 25)
    for index in range(limit):
        non_empty, matched, _ = _normalise_header_row(raw.iloc[index])
        if len(matched) < 2:
            continue
        score = len(matched) * 100 + non_empty
        if best is None or score > best[0]:
            best = (score, index, matched)

    if best is None:
        return None
    return best[1], best[2], best[0]


def infer_role(mapping: dict[str, str]) -> str | None:
    if "hospital_name" in mapping:
        return "public_hospitals"
    if "municipality" in mapping and "population" in mapping:
        return "lgu_population"
    return None


def _extract_preamble(raw: pd.DataFrame, header_index: int) -> tuple[str | None, str | None]:
    values: list[str] = []
    for index in range(header_index):
        for value in raw.iloc[index].tolist():
            text = clean_text(value)
            if text:
                values.append(text)
                break
    if not values:
        return None, None
    title = values[0]
    source_note = next((value for value in values[1:] if "source" in value.lower()), None)
    if source_note is None and len(values) > 1:
        source_note = values[1]
    return title, source_note


def _build_sheet_dataframe(
    raw: pd.DataFrame,
    header_index: int,
    mapping: dict[str, str],
) -> tuple[pd.DataFrame, list[str], int, int, int]:
    header_values = raw.iloc[header_index].tolist()
    names: list[str] = []
    seen: dict[str, int] = {}
    for position, value in enumerate(header_values):
        original = clean_text(value) or f"Column {position + 1}"
        count = seen.get(original, 0) + 1
        seen[original] = count
        names.append(original if count == 1 else f"{original} ({count})")

    data = raw.iloc[header_index + 1 :].copy()
    data.columns = names
    data["_source_row"] = data.index + 1

    value_columns = [name for name in names]
    blank_mask = data[value_columns].isna().all(axis=1)
    blank_rows = int(blank_mask.sum())
    data = data.loc[~blank_mask].copy()

    total_mask = data[value_columns].apply(
        lambda row: any(
            TOTAL_ROW_PATTERN.match(text)
            for text in (clean_text(value) for value in row)
            if text
        ),
        axis=1,
    )
    total_rows_skipped = int(total_mask.sum())
    data = data.loc[~total_mask].copy()
    data["_source_row"] = data["_source_row"].astype(int)

    return data, names, blank_rows, total_rows_skipped, len(data)


def _column_profiles(
    data: pd.DataFrame,
    original_columns: list[str],
    mapping: dict[str, str],
) -> list[ColumnProfileData]:
    reverse_mapping = {original: field_name for field_name, original in mapping.items()}
    profiles: list[ColumnProfileData] = []
    for column in original_columns:
        if column not in data.columns:
            continue
        series = data[column]
        sample_values = [
            _truncate(value, 80) or ""
            for value in series.dropna().drop_duplicates().head(3).tolist()
        ]
        profiles.append(
            ColumnProfileData(
                name=column,
                normalized_name=normalize_header(column),
                mapped_to=reverse_mapping.get(column),
                inferred_type=_infer_readable_type(series),
                non_null=int(series.notna().sum()),
                null_count=int(series.isna().sum()),
                unique_count=int(series.nunique(dropna=True)),
                sample_values=sample_values,
            )
        )
    return profiles


# ---------------------------------------------------------------------------
# Record cleaning
# ---------------------------------------------------------------------------


def _lgu_type(name: str) -> Literal["city", "municipality"]:
    lowered = name.lower()
    if lowered.startswith("city of") or re.search(r"\bcity\b", lowered):
        return "city"
    return "municipality"


def _short_lgu_name(name: str) -> str:
    return re.sub(r"^(city|municipality)\s+of\s+", "", name, flags=re.IGNORECASE).strip()


def _ownership_level(classification: str) -> str:
    lowered = classification.lower()
    if "national" in lowered or "doh" in lowered:
        return "national_government"
    if "provincial" in lowered:
        return "provincial_government"
    if "city government" in lowered:
        return "city_government"
    if "municipal" in lowered:
        return "municipal_government"
    return "other_public"


def _record_quality_issue(
    issues: list[QualityIssue],
    severity: Literal["info", "warning", "error"],
    code: str,
    message: str,
    *,
    sheet: str | None = None,
    row: int | None = None,
    field_name: str | None = None,
    value: Any = None,
) -> None:
    issues.append(
        QualityIssue(
            severity=severity,
            code=code,
            message=message,
            sheet=sheet,
            row=row,
            field=field_name,
            value=_truncate(value),
        )
    )


def _check_replacement_characters(
    row: pd.Series,
    columns: Iterable[str],
    issues: list[QualityIssue],
    sheet: str,
) -> None:
    for column in columns:
        text = clean_text(row.get(column))
        if text and "\ufffd" in text:
            _record_quality_issue(
                issues,
                "warning",
                "text.replacement_character",
                "A text value contains the Unicode replacement character (U+FFFD). "
                "The original character was lost in the workbook encoding; the value "
                "is preserved rather than guessed.",
                sheet=sheet,
                row=int(row["_source_row"]),
                field_name=column,
                value=text,
            )


def clean_lgus(
    sheet: SheetStats,
    data: pd.DataFrame,
    mapping: dict[str, str],
    issues: list[QualityIssue],
) -> tuple[pd.DataFrame, dict[str, str]]:
    records: list[dict[str, Any]] = []
    seen_keys: dict[str, str] = {}

    for _, row in data.iterrows():
        _check_replacement_characters(row, mapping.values(), issues, sheet.name)
        raw_name = clean_text(row.get(mapping["municipality"]))
        source_row = int(row["_source_row"])
        if not raw_name:
            _record_quality_issue(
                issues,
                "error",
                "lgu.missing_name",
                "Skipped an LGU row with no city/municipality name.",
                sheet=sheet.name,
                row=source_row,
            )
            continue

        key = normalize_lgu_key(raw_name)
        if not key:
            _record_quality_issue(
                issues,
                "error",
                "lgu.invalid_name",
                "Skipped an LGU row whose name could not be normalized.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping["municipality"],
                value=raw_name,
            )
            continue

        population_raw = row.get(mapping["population"])
        population_number = parse_number(population_raw)
        if population_number is None:
            _record_quality_issue(
                issues,
                "error",
                "lgu.missing_population",
                "Skipped an LGU row with a missing or non-numeric population.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping["population"],
                value=population_raw,
            )
            continue
        if population_number <= 0:
            _record_quality_issue(
                issues,
                "error",
                "lgu.non_positive_population",
                "Skipped an LGU row with a population that is not positive.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping["population"],
                value=population_raw,
            )
            continue
        if not float(population_number).is_integer():
            _record_quality_issue(
                issues,
                "warning",
                "lgu.fractional_population",
                "Population was rounded to a whole number.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping["population"],
                value=population_raw,
            )

        if key in seen_keys:
            _record_quality_issue(
                issues,
                "warning",
                "lgu.duplicate",
                f"Duplicate LGU record for '{raw_name}' was skipped; the first record is used.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping["municipality"],
                value=raw_name,
            )
            continue

        reported_hospital_count = None
        if "public_hospital_count" in mapping:
            reported_hospital_count = parse_number(row.get(mapping["public_hospital_count"]))
        reported_population_per_hospital = None
        if "population_per_public_hospital" in mapping:
            reported_population_per_hospital = parse_number(
                row.get(mapping["population_per_public_hospital"])
            )

        short_name = _short_lgu_name(raw_name)
        record = {
            "id": slugify(short_name),
            "name": raw_name,
            "short_name": short_name,
            "type": _lgu_type(raw_name),
            "province": PROVINCE,
            "population": int(round(population_number)),
            "reported_public_hospital_count": reported_hospital_count,
            "reported_population_per_public_hospital": reported_population_per_hospital,
            "source_sheet": sheet.name,
            "source_row": source_row,
        }
        records.append(record)
        seen_keys[key] = record["id"]

    columns = [
        "id",
        "name",
        "short_name",
        "type",
        "province",
        "population",
        "reported_public_hospital_count",
        "reported_population_per_public_hospital",
        "source_sheet",
        "source_row",
    ]
    frame = pd.DataFrame(records, columns=columns)
    if not frame.empty:
        duplicated_ids = frame[frame["id"].duplicated(keep=False)]["id"].unique().tolist()
        for duplicated_id in duplicated_ids:
            _record_quality_issue(
                issues,
                "error",
                "lgu.id_collision",
                f"Multiple LGU names produced the same identifier '{duplicated_id}'.",
            )
    return frame, seen_keys


def clean_facilities(
    sheet: SheetStats,
    data: pd.DataFrame,
    mapping: dict[str, str],
    lgu_ids_by_key: dict[str, str],
    lgu_names_by_key: dict[str, str],
    issues: list[QualityIssue],
) -> pd.DataFrame:
    records: list[dict[str, Any]] = []
    seen_exact: set[tuple[str, str, str]] = set()
    seen_ids: dict[str, int] = {}

    for _, row in data.iterrows():
        _check_replacement_characters(row, mapping.values(), issues, sheet.name)
        source_row = int(row["_source_row"])
        name = clean_text(row.get(mapping["hospital_name"]))
        if not name:
            _record_quality_issue(
                issues,
                "error",
                "facility.missing_name",
                "Skipped a facility row with no hospital name.",
                sheet=sheet.name,
                row=source_row,
            )
            continue

        municipality = clean_text(row.get(mapping["municipality"])) if "municipality" in mapping else None
        address = clean_text(row.get(mapping["address"])) if "address" in mapping else None
        classification = (
            clean_text(row.get(mapping["classification"])) if "classification" in mapping else None
        )
        if not municipality:
            _record_quality_issue(
                issues,
                "warning",
                "facility.missing_municipality",
                f"Hospital '{name}' has no city/municipality and cannot be linked to an LGU.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping.get("municipality"),
            )
        if not classification:
            _record_quality_issue(
                issues,
                "warning",
                "facility.missing_classification",
                f"Hospital '{name}' has no classification.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping.get("classification"),
            )
        if not address:
            _record_quality_issue(
                issues,
                "info",
                "facility.missing_address",
                f"Hospital '{name}' has no address.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping.get("address"),
            )

        exact_key = (name.casefold(), (municipality or "").casefold(), (address or "").casefold())
        if exact_key in seen_exact:
            _record_quality_issue(
                issues,
                "warning",
                "facility.duplicate_exact",
                f"Exact duplicate hospital row for '{name}' was skipped.",
                sheet=sheet.name,
                row=source_row,
            )
            continue
        seen_exact.add(exact_key)

        lgu_key = normalize_lgu_key(municipality)
        lgu_id = lgu_ids_by_key.get(lgu_key)
        lgu_name = lgu_names_by_key.get(lgu_key)
        if municipality and lgu_id is None:
            _record_quality_issue(
                issues,
                "warning",
                "facility.unmatched_lgu",
                f"Hospital '{name}' references '{municipality}', which is not in the population sheet.",
                sheet=sheet.name,
                row=source_row,
                field_name=mapping.get("municipality"),
                value=municipality,
            )

        reported_population = None
        if "population" in mapping:
            reported_population = parse_number(row.get(mapping["population"]))
            if reported_population is not None and not float(reported_population).is_integer():
                _record_quality_issue(
                    issues,
                    "warning",
                    "facility.fractional_population",
                    "Reported LGU population on a hospital row was rounded.",
                    sheet=sheet.name,
                    row=source_row,
                    field_name=mapping["population"],
                    value=row.get(mapping["population"]),
                )

        base_id = slugify(name) or "facility"
        seen_ids[base_id] = seen_ids.get(base_id, 0) + 1
        facility_id = base_id if seen_ids[base_id] == 1 else f"{base_id}-{seen_ids[base_id]}"

        classification_text = classification or "Unclassified public hospital"
        record = {
            "id": facility_id,
            "name": name,
            "classification": classification_text,
            "facility_type": "public_hospital",
            "ownership_level": _ownership_level(classification_text),
            "is_24_7": "24/7" in classification_text,
            "lgu_id": lgu_id,
            "municipality": municipality or "",
            "lgu_name": lgu_name,
            "address": address,
            "reported_population": int(round(reported_population))
            if reported_population is not None
            else None,
            "source_sheet": sheet.name,
            "source_row": source_row,
        }
        records.append(record)

    columns = [
        "id",
        "name",
        "classification",
        "facility_type",
        "ownership_level",
        "is_24_7",
        "lgu_id",
        "municipality",
        "lgu_name",
        "address",
        "reported_population",
        "source_sheet",
        "source_row",
    ]
    frame = pd.DataFrame(records, columns=columns)
    if not frame.empty:
        same_name = frame[frame["name"].str.casefold().duplicated(keep=False)]
        for name in same_name["name"].unique().tolist():
            _record_quality_issue(
                issues,
                "warning",
                "facility.duplicate_name",
                f"Multiple hospital records share the name '{name}'. All distinct addresses are retained.",
            )
    return frame


# ---------------------------------------------------------------------------
# Public loader
# ---------------------------------------------------------------------------


def _file_sha256(path: Path) -> str:
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def load_workbook_dataset(path: Path) -> LoadedDataset:
    if not path.exists():
        raise WorkbookLoadError(
            f"Workbook not found at {path}. Set HEALTHGAP_WORKBOOK_PATH to the .xlsx file."
        )
    if path.suffix.lower() not in {".xlsx", ".xlsm"}:
        raise WorkbookLoadError(f"Unsupported workbook type '{path.suffix}'. Expected .xlsx or .xlsm.")

    stat = path.stat()
    modified_at = datetime.fromtimestamp(stat.st_mtime, tz=timezone.utc)
    loaded_at = datetime.now(timezone.utc)

    try:
        workbook_sheets = pd.read_excel(
            path,
            sheet_name=None,
            header=None,
            dtype=object,
            engine="openpyxl",
        )
    except Exception as exc:  # pragma: no cover - depends on a corrupt workbook
        raise WorkbookLoadError(f"Unable to read workbook: {exc}") from exc

    issues: list[QualityIssue] = []
    sheet_stats: list[SheetStats] = []
    hospital_candidates: list[tuple[SheetStats, pd.DataFrame, dict[str, str]]] = []
    population_candidates: list[tuple[SheetStats, pd.DataFrame, dict[str, str]]] = []
    ignored_sheets: list[str] = []

    for sheet_name, raw in workbook_sheets.items():
        if raw.empty:
            ignored_sheets.append(sheet_name)
            continue
        detected = detect_header_row(raw)
        if detected is None:
            ignored_sheets.append(sheet_name)
            continue

        header_index, mapping, _score = detected
        role = infer_role(mapping)
        if role is None:
            ignored_sheets.append(sheet_name)
            continue

        data, original_columns, blank_rows, total_rows_skipped, data_rows = _build_sheet_dataframe(
            raw, header_index, mapping
        )
        title, source_note = _extract_preamble(raw, header_index)
        profiles = _column_profiles(data, original_columns, mapping)
        duplicate_row_count = int(data.duplicated(subset=original_columns, keep=False).sum())
        stats = SheetStats(
            name=sheet_name,
            role=role,
            header_row=header_index + 1,
            title=title,
            source_note=source_note,
            total_sheet_rows=len(raw),
            data_rows=data_rows,
            blank_rows=blank_rows,
            total_rows_skipped=total_rows_skipped,
            duplicate_row_count=duplicate_row_count,
            columns=profiles,
            mapping=mapping,
        )
        sheet_stats.append(stats)

        if total_rows_skipped:
            _record_quality_issue(
                issues,
                "info",
                "sheet.total_rows_skipped",
                f"Skipped {total_rows_skipped} summary/total row(s) so they are not analyzed as records.",
                sheet=sheet_name,
            )
        if blank_rows:
            _record_quality_issue(
                issues,
                "info",
                "sheet.blank_rows_skipped",
                f"Skipped {blank_rows} blank row(s).",
                sheet=sheet_name,
            )
        if duplicate_row_count:
            _record_quality_issue(
                issues,
                "warning",
                "sheet.duplicate_rows",
                f"{duplicate_row_count} row(s) participate in exact duplicate groups.",
                sheet=sheet_name,
            )

        if role == "public_hospitals":
            hospital_candidates.append((stats, data, mapping))
        else:
            population_candidates.append((stats, data, mapping))

    if ignored_sheets:
        _record_quality_issue(
            issues,
            "info",
            "sheet.ignored",
            "Sheets without a recognizable hospital or LGU-population table were ignored: "
            + ", ".join(ignored_sheets),
        )

    # Prefer the population sheet with the most usable rows; combine duplicates only
    # when they add new LGUs.
    lgus = pd.DataFrame()
    lgu_ids_by_key: dict[str, str] = {}
    lgu_names_by_key: dict[str, str] = {}

    if population_candidates:
        population_candidates.sort(key=lambda item: item[0].data_rows, reverse=True)
        cleaned_frames: list[pd.DataFrame] = []
        for stats, data, mapping in population_candidates:
            cleaned, ids = clean_lgus(stats, data, mapping, issues)
            if cleaned.empty:
                continue
            cleaned_frames.append(cleaned)
            for key, lgu_id in ids.items():
                lgu_ids_by_key.setdefault(key, lgu_id)
        if cleaned_frames:
            lgus = pd.concat(cleaned_frames, ignore_index=True)
            lgus = lgus.drop_duplicates(subset=["id"], keep="first").reset_index(drop=True)
            lgu_names_by_key = {
                normalize_lgu_key(row["name"]): row["name"] for _, row in lgus.iterrows()
            }

    facilities = pd.DataFrame()
    if hospital_candidates:
        frames: list[pd.DataFrame] = []
        for stats, data, mapping in hospital_candidates:
            frames.append(
                clean_facilities(
                    stats,
                    data,
                    mapping,
                    lgu_ids_by_key,
                    lgu_names_by_key,
                    issues,
                )
            )
        facilities = pd.concat(frames, ignore_index=True) if frames else pd.DataFrame()

    if facilities.empty:
        facilities = pd.DataFrame(
            columns=[
                "id",
                "name",
                "classification",
                "facility_type",
                "ownership_level",
                "is_24_7",
                "lgu_id",
                "municipality",
                "lgu_name",
                "address",
                "reported_population",
                "source_sheet",
                "source_row",
            ]
        )
        _record_quality_issue(
            issues,
            "error",
            "dataset.no_facility_table",
            "No hospital/facility table could be recognized. Facility indicators are unavailable.",
        )

    if lgus.empty:
        # Fallback: derive LGU population from the population repeated in hospital rows.
        if not facilities.empty and facilities["reported_population"].notna().any():
            derived_rows: list[dict[str, Any]] = []
            grouped = facilities.dropna(subset=["municipality"]).groupby(
                facilities["municipality"].str.casefold(), sort=False
            )
            for _, group in grouped:
                first = group.iloc[0]
                municipality = clean_text(first["municipality"])
                population = parse_number(first["reported_population"])
                if not municipality or population is None or population <= 0:
                    continue
                short_name = _short_lgu_name(municipality)
                derived_rows.append(
                    {
                        "id": slugify(short_name),
                        "name": municipality,
                        "short_name": short_name,
                        "type": _lgu_type(municipality),
                        "province": PROVINCE,
                        "population": int(round(population)),
                        "reported_public_hospital_count": None,
                        "reported_population_per_public_hospital": None,
                        "source_sheet": first["source_sheet"],
                        "source_row": int(first["source_row"]),
                    }
                )
            if derived_rows:
                lgus = pd.DataFrame(derived_rows)
                lgu_ids_by_key = {
                    normalize_lgu_key(row["name"]): row["id"] for _, row in lgus.iterrows()
                }
                lgu_names_by_key = {
                    normalize_lgu_key(row["name"]): row["name"] for _, row in lgus.iterrows()
                }
                facilities["lgu_id"] = facilities["municipality"].map(
                    lambda value: lgu_ids_by_key.get(normalize_lgu_key(value))
                )
                facilities["lgu_name"] = facilities["municipality"].map(
                    lambda value: lgu_names_by_key.get(normalize_lgu_key(value))
                )
                _record_quality_issue(
                    issues,
                    "warning",
                    "dataset.derived_population",
                    "No LGU population table was recognized; populations were derived by "
                    "deduplicating the population values repeated on hospital rows.",
                )
        else:
            _record_quality_issue(
                issues,
                "error",
                "dataset.no_population_table",
                "No LGU population table could be recognized. Population indicators are unavailable.",
            )
            lgus = pd.DataFrame(
                columns=[
                    "id",
                    "name",
                    "short_name",
                    "type",
                    "province",
                    "population",
                    "reported_public_hospital_count",
                    "reported_population_per_public_hospital",
                    "source_sheet",
                    "source_row",
                ]
            )

    # Validate population values repeated on facility rows against the LGU table.
    if not facilities.empty and not lgus.empty:
        population_by_lgu = {
            row["id"]: int(row["population"]) for _, row in lgus.iterrows()
        }
        for lgu_id, group in facilities.dropna(subset=["lgu_id"]).groupby("lgu_id"):
            reported = group["reported_population"].dropna()
            if reported.empty:
                continue
            reported_value = int(reported.iloc[0])
            if lgu_id in population_by_lgu and reported_value != population_by_lgu[lgu_id]:
                _record_quality_issue(
                    issues,
                    "warning",
                    "dataset.population_mismatch",
                    "The population repeated on hospital rows does not match the LGU "
                    f"population table for '{group.iloc[0]['lgu_name']}'.",
                    sheet=str(group.iloc[0]["source_sheet"]),
                    row=int(group.iloc[0]["source_row"]),
                    value=f"{reported_value} vs {population_by_lgu[lgu_id]}",
                )

        if len(facilities) > 1 and facilities["lgu_id"].notna().any():
            repeated = facilities.dropna(subset=["reported_population"]).groupby("lgu_id").size()
            if (repeated > 1).any():
                _record_quality_issue(
                    issues,
                    "info",
                    "dataset.repeated_population",
                    "Population is repeated on every hospital row. Analyses deduplicate "
                    "population by city/municipality and never sum this column.",
                )

    # Validate optional precomputed columns when they are populated.
    if not lgus.empty and not facilities.empty:
        counts = facilities.dropna(subset=["lgu_id"]).groupby("lgu_id").size().to_dict()
        for _, lgu in lgus.iterrows():
            reported_count = lgu.get("reported_public_hospital_count")
            actual_count = int(counts.get(lgu["id"], 0))
            if pd.notna(reported_count) and int(reported_count) != actual_count:
                _record_quality_issue(
                    issues,
                    "warning",
                    "dataset.hospital_count_mismatch",
                    f"Reported public hospital count for '{lgu['name']}' "
                    f"({int(reported_count)}) differs from the facility rows ({actual_count}). "
                    "The facility directory is used for analysis.",
                    sheet=str(lgu["source_sheet"]),
                    row=int(lgu["source_row"]),
                )

    # Explicit capability gaps found in the workbook structure.
    all_columns = {
        column.normalized_name
        for stats in sheet_stats
        for column in stats.columns
    }
    text_blob = " ".join(sorted(all_columns))
    if not any("latitude" in column or "longitude" in column or "coordinate" in column for column in all_columns):
        _record_quality_issue(
            issues,
            "warning",
            "capability.no_coordinates",
            "No latitude/longitude or geometry columns were found. The map and travel-time "
            "analyses cannot be calculated from this workbook.",
        )
    if not any("barangay" in column for column in all_columns):
        _record_quality_issue(
            issues,
            "warning",
            "capability.no_barangay_fields",
            "No barangay-level geography or population fields were found. The smallest "
            "analysis unit is the city/municipality.",
        )
    if not any("bed" in column for column in all_columns):
        _record_quality_issue(
            issues,
            "warning",
            "capability.no_beds",
            "No bed counts were found. Bed-capacity and bed-expansion scenarios cannot be assessed.",
        )
    if not any(
        token in text_blob
        for token in ("doctor", "nurse", "midwife", "personnel", "staff", "workforce", "service", "capacity")
    ):
        _record_quality_issue(
            issues,
            "warning",
            "capability.no_workforce_or_services",
            "No workforce, service, or facility-capacity fields were found. Staffing, service "
            "availability, and expansion scenarios cannot be assessed.",
        )

    if not lgus.empty:
        _record_quality_issue(
            issues,
            "info",
            "dataset.coverage",
            f"The workbook contains {len(lgus)} city/municipality population records and "
            f"{len(facilities)} public hospital directory rows. It does not establish that "
            "these are all LGUs or all health facilities in Bulacan.",
        )

    source_title = next((stats.title for stats in sheet_stats if stats.title), None)
    source_note = next((stats.source_note for stats in sheet_stats if stats.source_note), None)

    return LoadedDataset(
        path=path.resolve(),
        sha256=_file_sha256(path),
        size_bytes=stat.st_size,
        modified_at=modified_at,
        loaded_at=loaded_at,
        worksheets=list(workbook_sheets.keys()),
        source_title=source_title,
        source_note=source_note,
        lgus=lgus.reset_index(drop=True),
        facilities=facilities.reset_index(drop=True),
        sheets=sheet_stats,
        issues=issues,
    )
