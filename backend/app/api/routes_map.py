from __future__ import annotations

from fastapi import APIRouter, Depends

from app.api.deps import get_dataset, get_settings
from app.config import Settings
from app.data.excel_loader import LoadedDataset
from app.data.geospatial import (
    COORDINATES_NOTE,
    LGU_EXTENTS,
    REFERENCE_SOURCE,
    normalize_lgu,
)
from app.models import (
    MapBoundariesResponse,
    MapFacilitiesResponse,
    MapFacilityPoint,
    MapFeatureCollection,
)
from app.services.analytics import build_facility_out, lgu_metrics, response_meta

router = APIRouter(prefix="/map", tags=["map"])

MISSING_BOUNDARY_FIELDS = [
    "official PSA/NAMRIA boundary polygons",
    "barangay-level population",
    "road network or travel-time matrix",
]

BOUNDARY_REASON = (
    "Municipality extents are the supplied bounding boxes from the supplemental Bulacan "
    "spatial dataset, so each polygon only frames an LGU. Official PSA/NAMRIA boundary "
    "polygons are not loaded."
)


def _bounding_box_feature(
    min_lat: float, min_lng: float, max_lat: float, max_lng: float
) -> list[list[list[float]]]:
    """GeoJSON polygon rings use [longitude, latitude] order."""
    ring = [
        [min_lng, min_lat],
        [max_lng, min_lat],
        [max_lng, max_lat],
        [min_lng, max_lat],
        [min_lng, min_lat],
    ]
    return [ring]


@router.get("/boundaries", response_model=MapBoundariesResponse)
def map_boundaries(
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> MapBoundariesResponse:
    metrics = lgu_metrics(dataset, settings.default_population_per_facility_benchmark)
    by_lgu = {
        normalize_lgu(row["name"]): row for _, row in metrics.iterrows()
    } if not metrics.empty else {}

    features = []
    for extent in LGU_EXTENTS:
        row = by_lgu.get(normalize_lgu(extent.name))
        features.append(
            {
                "type": "Feature",
                "id": extent.psgc_code,
                "geometry": {
                    "type": "Polygon",
                    "coordinates": _bounding_box_feature(*extent.bounds),
                },
                "properties": {
                    "name": extent.name,
                    "psgc_code": extent.psgc_code,
                    "centroid": [extent.centroid[0], extent.centroid[1]],
                    "lgu_id": str(row["id"]) if row is not None else None,
                    "population": int(row["population"]) if row is not None else None,
                    "public_hospital_count": (
                        int(row["public_hospital_count"]) if row is not None else None
                    ),
                    "geometry_type": "bounding_box",
                },
            }
        )

    return MapBoundariesResponse(
        meta=response_meta(dataset, settings),
        available=bool(features),
        reason=BOUNDARY_REASON,
        source=REFERENCE_SOURCE,
        geometry_type="bounding_box",
        missing_fields=MISSING_BOUNDARY_FIELDS,
        feature_collection=MapFeatureCollection(features=features),
    )


@router.get("/facilities", response_model=MapFacilitiesResponse)
def map_facilities(
    dataset: LoadedDataset = Depends(get_dataset),
    settings: Settings = Depends(get_settings),
) -> MapFacilitiesResponse:
    points = []
    for _, row in dataset.facilities.sort_values(["municipality", "name"]).iterrows():
        facility = build_facility_out(row)
        coordinates = facility.coordinates
        points.append(
            MapFacilityPoint(
                facility=facility,
                coordinates=coordinates,
                mappable=coordinates is not None,
                reason=(
                    f"WGS84 coordinates from the supplemental Bulacan spatial dataset."
                    if coordinates is not None
                    else "No verified latitude/longitude is available for this hospital."
                ),
            )
        )

    mappable_total = sum(1 for point in points if point.mappable)
    return MapFacilitiesResponse(
        meta=response_meta(dataset, settings),
        available=mappable_total > 0,
        reason=COORDINATES_NOTE if mappable_total else (
            "No workbook hospital matched the supplemental coordinate reference."
        ),
        source=REFERENCE_SOURCE,
        total=len(points),
        points=points,
    )
