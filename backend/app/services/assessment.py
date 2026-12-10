from __future__ import annotations

from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.models import (
    ColumnProfile,
    DataQualitySummary,
    QualityIssueOut,
    SheetValidation,
    ValidationResponse,
)
from app.services.analytics import response_meta


def validation_response(dataset: LoadedDataset, settings: Settings) -> ValidationResponse:
    severity_counts = {"error": 0, "warning": 0, "info": 0}
    for issue in dataset.issues:
        severity_counts[issue.severity] += 1

    sheets: list[SheetValidation] = []
    missing_values = 0
    duplicate_records = 0
    for stats in dataset.sheets:
        profiles = [
            ColumnProfile(
                name=column.name,
                normalized_name=column.normalized_name,
                mapped_to=column.mapped_to,
                inferred_type=column.inferred_type,
                non_null=column.non_null,
                null_count=column.null_count,
                unique_count=column.unique_count,
                sample_values=column.sample_values,
            )
            for column in stats.columns
        ]
        missing_values += sum(column.null_count for column in profiles)
        duplicate_records += stats.duplicate_row_count
        sheets.append(
            SheetValidation(
                name=stats.name,
                role=stats.role,
                header_row=stats.header_row,
                title=stats.title,
                source_note=stats.source_note,
                total_sheet_rows=stats.total_sheet_rows,
                data_rows=stats.data_rows,
                blank_rows=stats.blank_rows,
                total_rows_skipped=stats.total_rows_skipped,
                duplicate_row_count=stats.duplicate_row_count,
                columns=profiles,
            )
        )

    issues = [
        QualityIssueOut(
            severity=issue.severity,
            code=issue.code,
            message=issue.message,
            sheet=issue.sheet,
            row=issue.row,
            field=issue.field,
            value=issue.value,
        )
        for issue in dataset.issues
    ]

    supported = [
        "City/municipality population totals and shares",
        "Public hospital directory and facility counts per LGU",
        "Residents per public hospital and public hospitals per 10,000 residents",
        "Facility gaps against a configurable planning benchmark",
        "Relative LGU priority ranking using supported indicators",
        "Hypothetical add/remove public hospital count scenarios",
    ]
    unsupported = [
        "Barangay-level underserved community identification (no barangay records)",
        "Official boundary polygons (only supplied LGU bounding boxes are available)",
        "Travel time, distance, or catchment accessibility (no geospatial/road data)",
        "Bed capacity, workforce, services, or utilization (no columns)",
        "Expansion, staffing, and bed scenarios (no capacity data)",
        "Private-sector and primary-care coverage (public hospitals only)",
        "Health outcomes or medical diagnoses (not a clinical dataset)",
    ]

    return ValidationResponse(
        meta=response_meta(dataset, settings),
        summary=DataQualitySummary(
            errors=severity_counts["error"],
            warnings=severity_counts["warning"],
            information=severity_counts["info"],
            missing_values=missing_values,
            duplicate_records=duplicate_records,
        ),
        sheets=sheets,
        issues=issues,
        supported_indicators=supported,
        unsupported_indicators=unsupported,
    )
