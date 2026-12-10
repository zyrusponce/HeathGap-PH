from __future__ import annotations

import pandas as pd


def test_workbook_structure_and_totals(dataset):
    assert dataset.worksheets == ["Public Hospitals", "LGU Population Summary"]
    assert len(dataset.lgus) == 14
    assert len(dataset.facilities) == 15
    assert dataset.total_population == 2_705_238
    assert dataset.source_title == "Bulacan Public Hospitals Directory & LGU Population"
    assert "2024 Philippine Statistics Authority" in (dataset.source_note or "")


def test_lgu_names_and_types_are_clean(dataset):
    assert set(dataset.lgus["id"]) == {
        "san-jose-del-monte",
        "santa-maria",
        "malolos",
        "san-miguel",
        "baliwag",
        "bocaue",
        "norzagaray",
        "hagonoy",
        "san-ildefonso",
        "calumpit",
        "plaridel",
        "guiguinto",
        "bulakan",
        "bustos",
    }
    assert dataset.lgus["name"].str.startswith(("City of", "Municipality of")).all()
    assert set(dataset.lgus["type"]) == {"city", "municipality"}
    assert dataset.lgus["population"].sum() == 2_705_238


def test_facilities_are_linked_and_have_no_coordinates(dataset):
    assert dataset.facilities["lgu_id"].notna().all()
    assert dataset.facilities["name"].is_unique
    assert "Bulacan Medical Center" in set(dataset.facilities["name"])
    assert "coordinates" not in dataset.facilities.columns
    assert dataset.facilities["ownership_level"].isin(
        {
            "national_government",
            "provincial_government",
            "city_government",
            "municipal_government",
            "other_public",
        }
    ).all()


def test_population_is_not_summed_per_hospital(dataset):
    malolos = dataset.facilities[dataset.facilities["lgu_id"] == "malolos"]
    assert len(malolos) == 2
    assert dataset.lgus.loc[dataset.lgus["id"] == "malolos", "population"].iloc[0] == 269_809


def test_totals_rows_are_skipped(dataset):
    assert not dataset.facilities["name"].str.startswith("Total").any()
    assert not dataset.lgus["name"].str.startswith("Total").any()
    total_skips = {sheet.name: sheet.total_rows_skipped for sheet in dataset.sheets}
    assert total_skips == {"Public Hospitals": 1, "LGU Population Summary": 1}


def test_quality_issues_document_missing_capabilities(dataset):
    codes = {issue.code for issue in dataset.issues}
    assert "capability.no_coordinates" in codes
    assert "capability.no_barangay_fields" in codes
    assert "capability.no_beds" in codes
    assert "capability.no_workforce_or_services" in codes
    assert "dataset.repeated_population" in codes


def test_header_rows_and_empty_columns_are_reported(dataset):
    assert {sheet.name: sheet.header_row for sheet in dataset.sheets} == {
        "Public Hospitals": 4,
        "LGU Population Summary": 4,
    }
    population_sheet = next(
        sheet for sheet in dataset.sheets if sheet.name == "LGU Population Summary"
    )
    empty_columns = {
        column.name: column.null_count
        for column in population_sheet.columns
        if column.inferred_type == "empty"
    }
    assert empty_columns == {
        "Public Hospital Count": 14,
        "Population per Public Hospital": 14,
    }


def test_repository_cache_and_reload(repository):
    first = repository.get()
    second = repository.get()
    assert first is second
    reloaded, changed = repository.reload()
    assert reloaded.sha256 == first.sha256
    assert changed is False
    assert isinstance(reloaded.lgus, pd.DataFrame)
