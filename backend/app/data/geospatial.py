"""Verified geospatial reference for the Bulacan public hospital dataset.

The workbook has no latitude/longitude or boundary geometry columns. This module
holds the coordinates and city/municipality extents supplied separately in the
Bulacan Public Hospitals, Spatial Coordinates, Boundary Geometry & Population
Dataset, so the map can join them to workbook records by hospital and LGU name.

Two limits are deliberate:

* Municipality extents are the supplied bounding boxes, not PSA/NAMRIA boundary
  polygons. They give map context only and must not be read as legal boundaries.
* No road network or travel-time matrix is supplied, so travel-time analysis
  stays unavailable.
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

REFERENCE_SOURCE = (
    "Bulacan Public Hospitals, Spatial Coordinates, Boundary Geometry & Population "
    "Dataset (WGS84 coordinates, municipal centroids and bounding boxes)"
)

COORDINATES_NOTE = (
    "Facility markers use WGS84 coordinates from the supplemental Bulacan spatial "
    "dataset, not from the workbook. Municipality extents are bounding boxes for "
    "context, not official boundary polygons."
)

PREFIX_PATTERN = re.compile(r"^(city of|municipality of|municipality|city)\s+", re.IGNORECASE)


def _normalize(value: str) -> str:
    text = unicodedata.normalize("NFKD", str(value))
    text = "".join(char for char in text if not unicodedata.combining(char)).casefold()
    text = re.sub(r"[^a-z0-9]+", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def normalize_lgu(value: str) -> str:
    """Reduce "City of Malolos" and "Malolos" to the same key."""
    return PREFIX_PATTERN.sub("", _normalize(value))


@dataclass(frozen=True)
class LguExtent:
    name: str
    psgc_code: str
    centroid: tuple[float, float]
    """(latitude, longitude) of the municipal centroid."""
    bounds: tuple[float, float, float, float]
    """(min_lat, min_lng, max_lat, max_lng) of the supplied bounding box."""


LGU_EXTENTS: tuple[LguExtent, ...] = (
    LguExtent("San Jose del Monte", "0301420000", (14.8139, 121.0453), (14.765, 121.001, 14.885, 121.125)),
    LguExtent("Santa Maria", "0301423000", (14.8167, 120.9667), (14.785, 120.935, 14.875, 121.035)),
    LguExtent("Malolos", "0301410000", (14.8433, 120.8114), (14.755, 120.765, 14.895, 120.865)),
    LguExtent("San Miguel", "0301421000", (15.1458, 120.9786), (15.075, 120.905, 15.265, 121.155)),
    LguExtent("Baliwag", "0301403000", (14.9547, 120.8969), (14.925, 120.855, 15.005, 120.945)),
    LguExtent("Bocaue", "0301404000", (14.7983, 120.9289), (14.775, 120.905, 14.835, 120.965)),
    LguExtent("Norzagaray", "0301413000", (14.9069, 121.0461), (14.855, 121.015, 14.995, 121.245)),
    LguExtent("Hagonoy", "0301409000", (14.8358, 120.7347), (14.755, 120.685, 14.885, 120.785)),
    LguExtent("San Ildefonso", "0301419000", (15.0792, 120.9419), (15.015, 120.895, 15.135, 121.115)),
    LguExtent("Calumpit", "0301407000", (14.9153, 120.7667), (14.875, 120.725, 14.965, 120.825)),
    LguExtent("Plaridel", "0301417000", (14.8872, 120.8586), (14.865, 120.825, 14.915, 120.905)),
    LguExtent("Guiguinto", "0301408000", (14.8333, 120.8833), (14.815, 120.855, 14.875, 120.915)),
    LguExtent("Bulakan", "0301405000", (14.7936, 120.8789), (14.735, 120.835, 14.835, 120.915)),
    LguExtent("Bustos", "0301406000", (14.9508, 120.9175), (14.905, 120.885, 14.975, 120.975)),
)

_EXTENTS_BY_LGU = {normalize_lgu(extent.name): extent for extent in LGU_EXTENTS}


def lgu_extent(value: str) -> LguExtent | None:
    return _EXTENTS_BY_LGU.get(normalize_lgu(value))


# (short LGU name, hospital name, latitude, longitude)
_HOSPITAL_ROWS: tuple[tuple[str, str, float, float], ...] = (
    ("Malolos", "Bulacan Medical Center", 14.8535, 120.8165),
    ("Malolos", "Dr. Felix T. Reyes Memorial Hospital", 14.7753, 120.8124),
    ("San Jose del Monte", "Ospital ng Lungsod ng San Jose del Monte", 14.8542, 121.0554),
    ("Santa Maria", "Rogaciano M. Mercado Memorial Hospital", 14.8184, 120.9598),
    ("Baliwag", "Baliuag District Hospital", 14.9598, 120.9038),
    ("San Miguel", "San Miguel District Hospital", 15.1370, 120.9648),
    ("Bocaue", "DOH - Joni Villanueva General Hospital", 14.8031, 120.9412),
    ("Norzagaray", "Norzagaray Municipal Hospital", 14.9095, 121.0457),
    ("Hagonoy", "Emilio G. Perez Memorial District Hospital", 14.8327, 120.7336),
    ("San Ildefonso", "M.S. Magbitang Ospital ng San Ildefonso", 15.0739, 120.9432),
    ("Calumpit", "Calumpit District Hospital", 14.9075, 120.7711),
    ("Plaridel", "Plaridel Infirmary", 14.8868, 120.8608),
    ("Guiguinto", "Mayor Isagani Pascual Memorial Hospital", 14.8369, 120.8753),
    ("Bulakan", "Gregorio del Pilar District Hospital", 14.7929, 120.8797),
    ("Bustos", "Bustos Community Hospital", 14.9535, 120.9163),
)

_HOSPITALS: dict[str, tuple[tuple[str, str, float, float], ...]] = {}
for _row in _HOSPITAL_ROWS:
    _HOSPITALS.setdefault(normalize_lgu(_row[0]), ())
    _HOSPITALS[normalize_lgu(_row[0])] = (*_HOSPITALS[normalize_lgu(_row[0])], _row)


def hospital_coordinates(name: str, municipality: str) -> tuple[float, float] | None:
    """Return (latitude, longitude) for a workbook hospital, or None if unmatched."""
    rows = _HOSPITALS.get(normalize_lgu(municipality), ())
    if not rows:
        return None
    target = _normalize(name)
    for _, reference_name, latitude, longitude in rows:
        if _normalize(reference_name) == target:
            return (latitude, longitude)
    # Workbook names add detail such as "(Bulacan Medical Center Annex)".
    partial = [
        (latitude, longitude)
        for _, reference_name, latitude, longitude in rows
        if _normalize(reference_name).startswith(target) or target.startswith(_normalize(reference_name))
    ]
    return partial[0] if len(partial) == 1 else None


def hospital_coordinate_coverage(facilities) -> tuple[int, int]:
    """Return (matched, total) hospital rows that resolve to supplied coordinates."""
    if facilities is None or facilities.empty:
        return (0, 0)
    total = 0
    matched = 0
    for _, row in facilities.iterrows():
        total += 1
        if hospital_coordinates(str(row["name"]), str(row["municipality"])) is not None:
            matched += 1
    return (matched, total)
