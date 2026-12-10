from __future__ import annotations

from fastapi import APIRouter

from app.api import (
    routes_analytics,
    routes_data,
    routes_entities,
    routes_map,
    routes_priority,
    routes_scenarios,
)

api_router = APIRouter(prefix="/api")
api_router.include_router(routes_data.router)
api_router.include_router(routes_entities.router)
api_router.include_router(routes_analytics.router)
api_router.include_router(routes_priority.router)
api_router.include_router(routes_scenarios.router)
api_router.include_router(routes_map.router)

__all__ = ["api_router"]
