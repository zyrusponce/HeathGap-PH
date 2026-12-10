from __future__ import annotations

from typing import Literal

from fastapi import APIRouter, Depends, Query

from app.api.deps import get_dataset, get_settings
from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.models import CommunitiesResponse, FacilitiesResponse
from app.services.analytics import (
    GEOGRAPHIC_NOTE,
    build_facility_out,
    build_lgu_out,
    lgu_metrics,
    response_meta,
)

router = APIRouter(tags=["geography"])


@router.get("/communities", response_model=CommunitiesResponse)
def list_communities(
    search: str | None = Query(default=None, max_length=120),
    lgu_type: Literal["city", "municipality"] | None = Query(default=None, alias="type"),
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> CommunitiesResponse:
    metrics = lgu_metrics(dataset, settings.default_population_per_facility_benchmark)
    rows = metrics.sort_values("population", ascending=False)
    if search:
        needle = search.casefold().strip()
        rows = rows[
            rows["name"].str.casefold().str.contains(needle, regex=False)
            | rows["short_name"].str.casefold().str.contains(needle, regex=False)
        ]
    if lgu_type:
        rows = rows[rows["type"] == lgu_type]
    return CommunitiesResponse(
        meta=response_meta(dataset, settings),
        total=int(len(rows)),
        geographic_level_note=GEOGRAPHIC_NOTE,
        rows=[build_lgu_out(row) for _, row in rows.iterrows()],
    )


@router.get("/facilities", response_model=FacilitiesResponse)
def list_facilities(
    search: str | None = Query(default=None, max_length=120),
    municipality: str | None = Query(default=None, max_length=120),
    classification: str | None = Query(default=None, max_length=160),
    ownership_level: str | None = Query(default=None, max_length=80),
    is_24_7: bool | None = Query(default=None),
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> FacilitiesResponse:
    rows = dataset.facilities.copy()
    if search:
        needle = search.casefold().strip()
        mask = (
            rows["name"].str.casefold().str.contains(needle, regex=False)
            | rows["municipality"].str.casefold().str.contains(needle, regex=False)
            | rows["classification"].str.casefold().str.contains(needle, regex=False)
            | rows["address"].fillna("").str.casefold().str.contains(needle, regex=False)
        )
        rows = rows[mask]
    if municipality:
        needle = municipality.casefold().strip()
        rows = rows[rows["municipality"].str.casefold().str.contains(needle, regex=False)]
    if classification:
        needle = classification.casefold().strip()
        rows = rows[rows["classification"].str.casefold() == needle]
    if ownership_level:
        rows = rows[rows["ownership_level"] == ownership_level]
    if is_24_7 is not None:
        rows = rows[rows["is_24_7"] == is_24_7]
    rows = rows.sort_values(["municipality", "name"])
    return FacilitiesResponse(
        meta=response_meta(dataset, settings),
        total=int(len(rows)),
        facility_type_note=(
            "Every facility in this response is a public hospital from the workbook. "
            "Primary-care facilities and private hospitals are not included."
        ),
        rows=[build_facility_out(row) for _, row in rows.iterrows()],
    )
