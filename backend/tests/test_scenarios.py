from __future__ import annotations

from app.models import ScenarioRequest
from app.services.scenario import run_scenario


def test_add_facility_scenario_improves_gap(client):
    response = client.post(
        "/api/scenarios/compare",
        json={
            "lgu_id": "santa-maria",
            "intervention": "add_facility",
            "count": 2,
        },
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["supported"] is True
    assert payload["applied_count"] == 2
    assert payload["baseline"]["public_hospital_count"] == 1
    assert payload["proposed"]["public_hospital_count"] == 3
    assert payload["proposed"]["facility_gap"] < payload["baseline"]["facility_gap"]
    assert payload["delta"]["public_hospital_count"] == 2.0
    assert payload["delta"]["facility_gap"] < 0
    assert payload["province"]["public_hospital_count"] == 17
    assert any("facility count only" in item for item in payload["limitations"])


def test_remove_facility_scenario_can_create_zero_hospital_lgu(client):
    response = client.post(
        "/api/scenarios/compare",
        json={"lgu_id": "bustos", "intervention": "remove_facility", "count": 1},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["supported"] is True
    assert payload["proposed"]["public_hospital_count"] == 0
    assert payload["proposed"]["population_per_public_hospital"] is None
    assert payload["proposed"]["facility_gap"] == 1


def test_remove_too_many_facilities_is_rejected(client):
    response = client.post(
        "/api/scenarios/compare",
        json={"lgu_id": "bustos", "intervention": "remove_facility", "count": 2},
    )
    assert response.status_code == 422


def test_unknown_lgu_is_not_found(client):
    response = client.post(
        "/api/scenarios/compare",
        json={"lgu_id": "not-a-real-lgu", "intervention": "add_facility", "count": 1},
    )
    assert response.status_code == 404


def test_unsupported_scenarios_return_baseline_and_reason(client):
    for intervention in ("expand_facility", "add_personnel", "add_beds"):
        response = client.post(
            "/api/scenarios/compare",
            json={"lgu_id": "santa-maria", "intervention": intervention, "count": 1},
        )
        assert response.status_code == 200
        payload = response.json()
        assert payload["supported"] is False
        assert payload["proposed"] is None
        assert payload["delta"] is None
        assert payload["baseline"]["name"] == "Municipality of Santa Maria"
        assert payload["reason"]
        assert payload["missing_fields"]


def test_scenario_does_not_mutate_source_dataset(dataset):
    original_selected = dataset.facilities[
        dataset.facilities["lgu_id"] == "santa-maria"
    ].shape[0]
    original_total = len(dataset.facilities)
    from app.config import Settings

    run_scenario(
        dataset,
        Settings(),
        ScenarioRequest(lgu_id="santa-maria", intervention="add_facility", count=5),
    )
    assert (
        dataset.facilities[dataset.facilities["lgu_id"] == "santa-maria"].shape[0]
        == original_selected
    )
    assert len(dataset.facilities) == original_total
