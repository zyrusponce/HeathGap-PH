from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api import api_router
from app.api.deps import get_repository, get_settings
from app.config import Settings
from app.data.excel_loader import WorkbookLoadError
from app.services.analytics import dataset_summary

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
logger = logging.getLogger("healthgap")

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    repository = get_repository()
    dataset = repository.get()
    logger.info(
        "Loaded workbook %s: %s LGUs, %s public hospitals, %s residents (sha256 %s…)",
        dataset.path.name,
        len(dataset.lgus),
        len(dataset.facilities),
        f"{dataset.total_population:,}",
        dataset.sha256[:12],
    )
    yield


app = FastAPI(
    title="HealthGap PH Backend",
    description=(
        "Decision-support API built directly from the Bulacan Public Hospitals and LGU "
        "Population workbook. Unsupported indicators return explicit capability flags "
        "instead of fabricated values."
    ),
    version="0.1.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router)


@app.exception_handler(WorkbookLoadError)
async def workbook_error_handler(_request: Request, exc: WorkbookLoadError) -> JSONResponse:
    return JSONResponse(
        status_code=503,
        content={
            "detail": str(exc),
            "code": "workbook_unavailable",
            "hint": "Set HEALTHGAP_WORKBOOK_PATH to the .xlsx workbook and retry.",
        },
    )


@app.get("/", tags=["service"])
def root() -> dict[str, object]:
    return {
        "service": "HealthGap PH backend",
        "version": "0.1.0",
        "docs": "/docs",
        "api": "/api",
        "dataset": dataset_summary(get_repository().get()).model_dump(mode="json"),
    }


@app.get("/api/health", tags=["service"])
def health() -> dict[str, object]:
    repository = get_repository()
    try:
        dataset = repository.get()
        return {
            "status": "ok",
            "time": datetime.now(timezone.utc).isoformat(),
            "workbook": dataset.path.name,
            "sha256": dataset.sha256,
            "lgus": int(len(dataset.lgus)),
            "public_hospitals": int(len(dataset.facilities)),
            "total_population": int(dataset.total_population),
            "loaded_at": dataset.loaded_at.isoformat(),
        }
    except WorkbookLoadError as exc:
        return {
            "status": "error",
            "time": datetime.now(timezone.utc).isoformat(),
            "detail": str(exc),
        }


__all__ = ["app", "settings"]
