"""FastAPI route handlers for APEX LIVE internal API."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query

from app.core.config import Settings, get_settings
from app.models.telemetry import (
    DriversResponse,
    HealthResponse,
    LapsResponse,
    LocationResponse,
    MeetingsResponse,
    RaceControlResponse,
    SeasonsResponse,
    SessionOverviewResponse,
    SessionsResponse,
    TelemetryResponse,
)
from app.providers.openf1 import OpenF1Provider
from app.services.cache import LocalCache
from app.services.telemetry_service import TelemetryService

router = APIRouter(prefix="/api", tags=["apex-live"])

_cache_instance: LocalCache | None = None


def get_cache(settings: Settings = Depends(get_settings)) -> LocalCache:
    global _cache_instance
    if _cache_instance is None:
        _cache_instance = LocalCache(
            cache_dir=settings.resolved_cache_dir,
            ttl_seconds=settings.cache_ttl_seconds,
        )
    return _cache_instance


def get_telemetry_service(
    settings: Settings = Depends(get_settings),
    cache: LocalCache = Depends(get_cache),
) -> TelemetryService:
    provider = OpenF1Provider(
        base_url=settings.openf1_base_url,
        timeout_seconds=settings.http_timeout_seconds,
    )
    return TelemetryService(provider=provider, cache=cache)


@router.get("/health", response_model=HealthResponse)
async def health(settings: Settings = Depends(get_settings)) -> HealthResponse:
    return HealthResponse(
        provider_base_url=settings.openf1_base_url,
        cache_dir=settings.cache_dir,
        cache_ttl_seconds=settings.cache_ttl_seconds,
    )


@router.get("/seasons", response_model=SeasonsResponse)
async def list_seasons(
    service: TelemetryService = Depends(get_telemetry_service),
) -> SeasonsResponse:
    return service.get_seasons()


@router.get("/meetings", response_model=MeetingsResponse)
async def list_meetings(
    year: int = Query(..., ge=2023, le=2030),
    service: TelemetryService = Depends(get_telemetry_service),
) -> MeetingsResponse:
    return await service.get_meetings(year)


@router.get("/sessions", response_model=SessionsResponse)
async def list_sessions(
    meeting_key: int = Query(..., ge=1),
    service: TelemetryService = Depends(get_telemetry_service),
) -> SessionsResponse:
    return await service.get_sessions(meeting_key)


@router.get("/drivers", response_model=DriversResponse)
async def list_drivers(
    session_key: int = Query(..., ge=1),
    service: TelemetryService = Depends(get_telemetry_service),
) -> DriversResponse:
    return await service.get_drivers(session_key)


@router.get("/telemetry", response_model=TelemetryResponse)
async def get_telemetry(
    session_key: int = Query(..., ge=1),
    driver_number: int = Query(..., ge=1),
    service: TelemetryService = Depends(get_telemetry_service),
) -> TelemetryResponse:
    return await service.get_telemetry(session_key, driver_number)


@router.get("/location", response_model=LocationResponse)
async def get_location(
    session_key: int = Query(..., ge=1),
    driver_number: int = Query(..., ge=1),
    service: TelemetryService = Depends(get_telemetry_service),
) -> LocationResponse:
    return await service.get_location(session_key, driver_number)


@router.get("/laps", response_model=LapsResponse)
async def get_laps(
    session_key: int = Query(..., ge=1),
    driver_number: int = Query(..., ge=1),
    service: TelemetryService = Depends(get_telemetry_service),
) -> LapsResponse:
    return await service.get_laps(session_key, driver_number)


@router.get("/race-control", response_model=RaceControlResponse)
async def get_race_control(
    session_key: int = Query(..., ge=1),
    service: TelemetryService = Depends(get_telemetry_service),
) -> RaceControlResponse:
    return await service.get_race_control(session_key)


@router.get("/session-overview", response_model=SessionOverviewResponse)
async def get_session_overview(
    session_key: int = Query(..., ge=1),
    driver_number: int | None = Query(default=None, ge=1),
    service: TelemetryService = Depends(get_telemetry_service),
) -> SessionOverviewResponse:
    return await service.get_session_overview(session_key, driver_number)
