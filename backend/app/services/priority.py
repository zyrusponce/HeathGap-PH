from __future__ import annotations

from typing import Any

import pandas as pd

from app.models import (
    PriorityCounts,
    PriorityCriterion,
    PriorityRow,
)

# HealthGap PH priority methodology (public hospitals only).
DEFAULT_WEIGHTS: dict[str, float] = {
    "population_per_hospital": 0.50,
    "facility_gap": 0.30,
    "zero_facility": 0.20,
}

DEFAULT_THRESHOLDS: dict[str, float] = {
    "critical": 75.0,
    "high": 50.0,
    "moderate": 25.0,
}

CRITERION_LABELS = {
    "population_per_hospital": "Population per public hospital",
    "facility_gap": "Public hospital deficit",
    "zero_facility": "Zero-facility equity flag",
}


def normalize_weights(weights: dict[str, float]) -> dict[str, float]:
    cleaned: dict[str, float] = {}
    for key in DEFAULT_WEIGHTS:
        value = float(weights.get(key, 0.0))
        if value < 0:
            raise ValueError(f"Weight '{key}' cannot be negative.")
        cleaned[key] = value
    total = sum(cleaned.values())
    if total <= 0:
        raise ValueError("At least one priority weight must be greater than zero.")
    return {key: round(value / total, 6) for key, value in cleaned.items()}


def validate_thresholds(thresholds: dict[str, float]) -> dict[str, float]:
    critical = float(thresholds["critical"])
    high = float(thresholds["high"])
    moderate = float(thresholds["moderate"])
    if not (critical > high > moderate >= 0):
        raise ValueError(
            "Thresholds must satisfy critical > high > moderate >= 0."
        )
    return {
        "critical": round(critical, 2),
        "high": round(high, 2),
        "moderate": round(moderate, 2),
    }


def _classify(score: float, thresholds: dict[str, float]) -> str:
    if score >= thresholds["critical"]:
        return "Critical"
    if score >= thresholds["high"]:
        return "High"
    if score >= thresholds["moderate"]:
        return "Moderate"
    return "Low"


def _minmax(series: pd.Series) -> tuple[pd.Series, float, float]:
    """Normalize a series to 0-100 across the evaluated LGUs.

    Returns the normalized series plus the min and max raw values so the
    explanations can quote them.
    """

    low = float(series.min())
    high = float(series.max())
    if high == low:
        return series * 0.0, low, high
    return (series - low) / (high - low) * 100.0, low, high


def compute_priority(
    metrics: pd.DataFrame,
    weights: dict[str, float] | None = None,
    thresholds: dict[str, float] | None = None,
) -> dict[str, Any]:
    normalized_weights = normalize_weights(weights or DEFAULT_WEIGHTS)
    normalized_thresholds = validate_thresholds(thresholds or DEFAULT_THRESHOLDS)

    if metrics.empty:
        return {
            "weights": normalized_weights,
            "thresholds": normalized_thresholds,
            "rows": [],
        }

    frame = metrics.copy()
    frame["population"] = frame["population"].astype(int)
    frame["public_hospital_count"] = frame["public_hospital_count"].astype(int)

    # PPH_i = P_i / max(H_i, 1): zero-facility LGUs keep their full burden.
    frame["_pph"] = frame["population"] / frame["public_hospital_count"].clip(lower=1)
    # Gap_i = max(0, P_i / B - H_i), already computed in lgu_metrics.
    frame["_gap"] = frame["facility_gap"].astype(float)
    frame["_unserved"] = (frame["public_hospital_count"] == 0).astype(float)

    frame["_norm_pph"], pph_min, pph_max = _minmax(frame["_pph"])
    frame["_norm_gap"], gap_min, gap_max = _minmax(frame["_gap"])
    frame["_norm_unserved"] = frame["_unserved"] * 100.0

    frame["_score"] = (
        normalized_weights["population_per_hospital"] * frame["_norm_pph"]
        + normalized_weights["facility_gap"] * frame["_norm_gap"]
        + normalized_weights["zero_facility"] * frame["_norm_unserved"]
    ).round(2)
    frame["_classification"] = [
        _classify(value, normalized_thresholds) for value in frame["_score"]
    ]

    frame = frame.sort_values(
        ["_score", "_pph", "population"],
        ascending=[False, False, False],
    ).reset_index(drop=True)

    rows: list[PriorityRow] = []
    for rank, (_, row) in enumerate(frame.iterrows(), start=1):
        population = int(row["population"])
        count = int(row["public_hospital_count"])
        pph = float(row["_pph"])
        required = int(row["required_facilities"])
        gap = int(row["facility_gap"])
        unserved = bool(row["_unserved"])
        share = float(row["population_share_pct"])

        pph_norm = float(row["_norm_pph"])
        gap_norm = float(row["_norm_gap"])
        unserved_norm = float(row["_norm_unserved"])

        if unserved:
            pph_explanation = (
                f"No public hospital is listed for this LGU, so its full population of "
                f"{population:,} is counted as the per-hospital burden."
            )
        else:
            pph_explanation = (
                f"{population:,} residents ÷ {count} public hospital(s) = {pph:,.0f} "
                f"residents per public hospital; the LGUs in scope range from "
                f"{pph_min:,.0f} to {pph_max:,.0f}."
            )
        gap_explanation = (
            f"{gap} of {required} required public hospital(s) are missing at the configured "
            f"benchmark; the LGUs in scope range from {gap_min:,.0f} to {gap_max:,.0f}."
        )
        unserved_explanation = (
            "This LGU has no public hospital, so it receives the full zero-facility "
            "equity weight."
            if unserved
            else "This LGU has at least one public hospital, so the zero-facility flag is 0."
        )

        criteria = [
            PriorityCriterion(
                key="population_per_hospital",
                label=CRITERION_LABELS["population_per_hospital"],
                weight=normalized_weights["population_per_hospital"],
                raw_value=round(pph, 2),
                unit="residents per hospital",
                normalized=round(pph_norm, 2),
                contribution=round(
                    normalized_weights["population_per_hospital"] * pph_norm, 2
                ),
                explanation=pph_explanation,
            ),
            PriorityCriterion(
                key="facility_gap",
                label=CRITERION_LABELS["facility_gap"],
                weight=normalized_weights["facility_gap"],
                raw_value=float(gap),
                unit="hospitals",
                normalized=round(gap_norm, 2),
                contribution=round(
                    normalized_weights["facility_gap"] * gap_norm, 2
                ),
                explanation=gap_explanation,
            ),
            PriorityCriterion(
                key="zero_facility",
                label=CRITERION_LABELS["zero_facility"],
                weight=normalized_weights["zero_facility"],
                raw_value=1.0 if unserved else 0.0,
                unit="flag (0 or 1)",
                normalized=round(unserved_norm, 2),
                contribution=round(
                    normalized_weights["zero_facility"] * unserved_norm, 2
                ),
                explanation=unserved_explanation,
            ),
        ]
        score = float(row["_score"])
        classification = str(row["_classification"])
        rows.append(
            PriorityRow(
                rank=rank,
                lgu_id=str(row["id"]),
                name=str(row["name"]),
                type=str(row["type"]),
                population=population,
                public_hospital_count=count,
                population_per_public_hospital=(
                    round(float(row["population_per_public_hospital"]), 2)
                    if pd.notna(row["population_per_public_hospital"])
                    else None
                ),
                zero_facility=unserved,
                required_facilities=required,
                facility_gap=gap,
                criteria=criteria,
                score=round(score, 2),
                classification=classification,
                explanations=[
                    pph_explanation,
                    gap_explanation,
                    unserved_explanation,
                    f"Priority score {score:.2f}/100 — {classification} "
                    f"({share:.2f}% of the population in scope).",
                ],
            )
        )

    return {
        "weights": normalized_weights,
        "thresholds": normalized_thresholds,
        "rows": rows,
    }


def priority_counts(rows: list[PriorityRow]) -> PriorityCounts:
    return PriorityCounts(
        critical=sum(1 for row in rows if row.classification == "Critical"),
        high=sum(1 for row in rows if row.classification == "High"),
        moderate=sum(1 for row in rows if row.classification == "Moderate"),
        low=sum(1 for row in rows if row.classification == "Low"),
    )
