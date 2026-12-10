from __future__ import annotations

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = BACKEND_DIR.parent


class Settings(BaseSettings):
    """Runtime settings.

    Environment variables use the ``HEALTHGAP_`` prefix, for example
    ``HEALTHGAP_WORKBOOK_PATH`` or ``HEALTHGAP_CORS_ORIGINS``.
    """

    model_config = SettingsConfigDict(
        env_prefix="HEALTHGAP_",
        env_file=BACKEND_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    workbook_path: Path = REPO_ROOT / "datatsets" / "Bulacan_Public_Hospitals_and_Population.xlsx"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    default_population_per_facility_benchmark: int = 100_000
    benchmark_note: str = (
        "Configurable planning assumption used for relative gap analysis; "
        "it is not an official DOH standard or a value supplied by the workbook."
    )
    reload_on_file_change: bool = True

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]

    def resolve_workbook_path(self) -> Path:
        if self.workbook_path.exists():
            return self.workbook_path.resolve()

        # A small convenience for a moved workbook. Only probe known data folders
        # instead of scanning node_modules or the whole repository.
        for folder_name in ("datatsets", "datasets", "data"):
            folder = REPO_ROOT / folder_name
            if not folder.is_dir():
                continue
            matches = sorted(folder.glob("*.xlsx"))
            if len(matches) == 1:
                return matches[0].resolve()
            preferred = [path for path in matches if "bulacan" in path.name.lower()]
            if len(preferred) == 1:
                return preferred[0].resolve()

        return self.workbook_path
