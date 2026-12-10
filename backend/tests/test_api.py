from __future__ import annotations

import math

import pytest


def test_health_and_summary(client):
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["status"] == "ok"
    assert body["lgus"] == 14
    assert body["public_hospitals"] == 15
    assert body["total_population"] == 2_705_238

    summary = client.get("/api/data/summary")
    assert summary.status_code == 200
    payload = summary.json()
    assert payload["dataset"]["lgu_count"] == 14
    assert payload["dataset"]["public_hospital_count"] == 15
    assert payload["capabilities"]["population"]["available"] is True
    assert payload["capabilities"]["geographic_coordinates"]["available"] is True
    assert payload["capabilities"]["scenario_add_facility"]["available"] is True
    assert payload["limitations"]


def test_communities_are_lgu_level_not_barangays(client):
    response = client.get("/api/communities")
    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 14
    assert "No barangay" in payload["geographic_level_note"]
    assert {row["type"] for row in payload["rows"]} == {"city", "municipality"}
    assert all(row["population"] > 0 for row in payload["rows"])
    assert payload["rows"][0]["name"] == "City of San Jose del Monte"

    filtered = client.get("/api/communities", params={"search": "malolos"}).json()
    assert filtered["total"] == 1
    assert filtered["rows"][0]["short_name"] == "Malolos"


def test_facilities_are_returned_with_supplied_coordinates(client):
    response = client.get("/api/facilities")
    assert response.status_code == 200
    payload = response.json()
    assert payload["total"] == 15
    assert len(payload["rows"]) == 15
    assert all(row["coordinates"] is not None for row in payload["rows"])
    assert all(row["mappable"] is True for row in payload["rows"])
    assert all(row["coordinate_source"] for row in payload["rows"])
    assert all(row["facility_type"] == "public_hospital" for row in payload["rows"])

    # Coordinates must stay inside the Bulacan envelope supplied with the dataset.
    for row in payload["rows"]:
        latitude, longitude = row["coordinates"]
        assert 14.6 <= latitude <= 15.3
        assert 120.6 <= longitude <= 121.3

    malolos = client.get("/api/facilities", params={"municipality": "Malolos"}).json()
    assert {tuple(row["coordinates"]) for row in malolos["rows"]} == {
        (14.8535, 120.8165),
        (14.7753, 120.8124),
    }

    filtered = client.get("/api/facilities", params={"municipality": "Malolos"}).json()
    assert filtered["total"] == 2
    assert filtered["rows"][0]["lgu_id"] == "malolos"


def test_dashboard_totals_and_capability_flags(client):
    response = client.get("/api/dashboard/overview")
    assert response.status_code == 200
    payload = response.json()
    assert payload["province"]["total_population"] == 2_705_238
    assert payload["province"]["public_hospital_count"] == 15
    assert payload["province"]["lgu_count"] == 14
    assert payload["province"]["lgu_with_public_hospital"] == 14
    assert payload["gap_summary"]["lgu_below_benchmark"] == 12
    assert payload["gap_summary"]["lgu_meeting_benchmark"] == 2
    assert payload["gap_summary"]["total_facility_gap"] == 19
    assert payload["priority_summary"]["top_lgus"][0]["name"] == "City of San Jose del Monte"
    assert payload["data_quality"]["warnings"] >= 1


def test_population_analysis(client):
    response = client.get("/api/analysis/population")
    assert response.status_code == 200
    payload = response.json()["analysis"]
    assert payload["total_population"] == 2_705_238
    assert payload["lgu_count"] == 14
    assert len(payload["rows"]) == 14
    assert payload["largest_lgu"]["name"] == "City of San Jose del Monte"
    assert payload["smallest_lgu"]["name"] == "Municipality of Bustos"
    assert payload["rows"][0]["population"] > payload["rows"][1]["population"]


def test_gap_analysis_default_benchmark(client):
    response = client.get("/api/analysis/gaps")
    assert response.status_code == 200
    payload = response.json()["analysis"]
    assert payload["benchmark"]["population_per_facility"] == 100_000
    assert payload["benchmark"]["source"] == "configured_assumption"
    assert payload["summary"]["total_required_facilities"] == 34
    assert payload["summary"]["total_facility_gap"] == 19
    assert payload["summary"]["highest_gap_lgu"] == "City of San Jose del Monte"
    assert len(payload["rows"]) == 14
    by_name = {row["name"]: row for row in payload["rows"]}
    assert by_name["City of San Jose del Monte"]["required_facilities"] == 7
    assert by_name["City of San Jose del Monte"]["facility_gap"] == 6
    assert by_name["Municipality of Bulakan"]["coverage_status"] == "meets_benchmark"


def test_gap_analysis_custom_benchmark(client):
    response = client.get(
        "/api/analysis/gaps", params={"population_per_facility_benchmark": 200_000}
    )
    assert response.status_code == 200
    payload = response.json()["analysis"]
    assert payload["benchmark"]["population_per_facility"] == 200_000
    assert payload["benchmark"]["source"] == "user_supplied"
    assert payload["summary"]["total_required_facilities"] == sum(
        math.ceil(row["population"] / 200_000) for row in payload["rows"]
    )
    assert payload["summary"]["total_facility_gap"] == (
        payload["summary"]["total_required_facilities"] - 15
    )


def test_accessibility_is_explicitly_unavailable(client):
    response = client.get("/api/analysis/accessibility")
    assert response.status_code == 200
    payload = response.json()["analysis"]
    assert payload["available"] is False
    assert payload["data"] == []
    assert any("latitude" in field or "longitude" in field for field in payload["missing_fields"])
    assert payload["required_inputs"]


def test_priority_ranking_defaults(client):
    response = client.get("/api/priority/rankings")
    assert response.status_code == 200
    payload = response.json()
    assert len(payload["rows"]) == 14
    assert payload["rows"][0]["name"] == "City of San Jose del Monte"
    assert payload["rows"][0]["classification"] == "Critical"
    assert payload["rows"][0]["rank"] == 1
    assert sum(payload["weights"].values()) == pytest.approx(1.0, abs=0.0001)
    for row in payload["rows"]:
        assert sum(item["contribution"] for item in row["criteria"]) == pytest.approx(
            row["score"], abs=0.05
        )
        assert row["classification"] in {"Critical", "High", "Moderate", "Low"}
    assert payload["summary"]["critical"] == 1
    assert sum(payload["summary"].values()) == 14


def test_priority_custom_weights_and_invalid_input(client):
    response = client.get(
        "/api/priority/rankings",
        params={
            "weight_population_per_hospital": 1,
            "weight_facility_gap": 0,
            "weight_zero_facility": 0,
        },
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["weights"] == {
        "population_per_hospital": 1.0,
        "facility_gap": 0.0,
        "zero_facility": 0.0,
    }
    assert payload["rows"][0]["name"] == "City of San Jose del Monte"

    zero_weights = client.get(
        "/api/priority/rankings",
        params={
            "weight_population_per_hospital": 0,
            "weight_facility_gap": 0,
            "weight_zero_facility": 0,
        },
    )
    assert zero_weights.status_code == 422

    invalid_thresholds = client.get(
        "/api/priority/rankings",
        params={
            "critical_threshold": 30,
            "high_threshold": 55,
            "moderate_threshold": 80,
        },
    )
    assert invalid_thresholds.status_code == 422


def test_validation_report_exposes_columns_and_gaps(client):
    response = client.get("/api/data/validation-report")
    assert response.status_code == 200
    payload = response.json()
    assert payload["summary"]["errors"] == 0
    assert payload["summary"]["warnings"] >= 1
    assert {sheet["name"] for sheet in payload["sheets"]} == {
        "Public Hospitals",
        "LGU Population Summary",
    }
    assert any(
        sheet["role"] == "lgu_population"
        and any(column["name"] == "Public Hospital Count" for column in sheet["columns"])
        for sheet in payload["sheets"]
    )
    assert any("Barangay" in item for item in payload["unsupported_indicators"])
    assert any(issue["code"] == "capability.no_coordinates" for issue in payload["issues"])


def test_map_endpoints_return_supplied_geometry(client):
    boundaries = client.get("/api/map/boundaries")
    assert boundaries.status_code == 200
    payload = boundaries.json()
    assert payload["available"] is True
    assert payload["geometry_type"] == "bounding_box"
    assert payload["feature_collection"]["type"] == "FeatureCollection"
    features = payload["feature_collection"]["features"]
    assert len(features) == 14
    assert {feature["properties"]["name"] for feature in features} >= {"Malolos", "Bustos"}
    for feature in features:
        assert feature["geometry"]["type"] == "Polygon"
        ring = feature["geometry"]["coordinates"][0]
        assert len(ring) == 5
        assert ring[0] == ring[-1]
        assert feature["properties"]["lgu_id"]
        assert feature["properties"]["population"] > 0

    facilities = client.get("/api/map/facilities")
    assert facilities.status_code == 200
    payload = facilities.json()
    assert payload["available"] is True
    assert payload["total"] == 15
    assert all(point["mappable"] is True for point in payload["points"])
    assert all(len(point["coordinates"]) == 2 for point in payload["points"])


def test_reload_endpoint(client):
    response = client.post("/api/data/reload")
    assert response.status_code == 200
    payload = response.json()
    assert payload["reloaded"] is True
    assert payload["summary"]["public_hospital_count"] == 15
