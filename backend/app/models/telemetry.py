"""Pydantic models for APEX LIVE internal API responses."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class ApiErrorDetail(BaseModel):
    code: str
    message: str
    retryable: bool = True


class ApiErrorResponse(BaseModel):
    error: ApiErrorDetail


class SourceMetadata(BaseModel):
    provider: str = "openf1"
    is_historical: bool = True
    data_mode: str = "HISTORICAL_REPLAY"
    retrieved_at: str
    cache_hit: bool = False
    year: int | None = None
    meeting_key: int | None = None
    session_key: int | None = None
    driver_number: int | None = None
    record_count: int = 0
    note: str | None = None


class HealthResponse(BaseModel):
    status: str = "ok"
    app: str = "APEX LIVE API"
    data_mode: str = "HISTORICAL_REPLAY"
    provider: str = "openf1"
    provider_base_url: str
    cache_dir: str
    cache_ttl_seconds: int


class SeasonsResponse(BaseModel):
    seasons: list[int]
    metadata: SourceMetadata


class MeetingSummary(BaseModel):
    meeting_key: int
    meeting_name: str
    meeting_official_name: str | None = None
    location: str | None = None
    country_name: str | None = None
    country_code: str | None = None
    circuit_short_name: str | None = None
    year: int
    date_start: str | None = None


class MeetingsResponse(BaseModel):
    meetings: list[MeetingSummary]
    metadata: SourceMetadata


class SessionSummary(BaseModel):
    session_key: int
    meeting_key: int
    session_name: str
    session_type: str | None = None
    date_start: str | None = None
    date_end: str | None = None
    gmt_offset: str | None = None
    country_name: str | None = None
    circuit_short_name: str | None = None
    year: int | None = None


class SessionsResponse(BaseModel):
    sessions: list[SessionSummary]
    metadata: SourceMetadata


class DriverSummary(BaseModel):
    driver_number: int
    broadcast_name: str | None = None
    full_name: str | None = None
    name_acronym: str | None = None
    team_name: str | None = None
    team_colour: str | None = None
    country_code: str | None = None
    session_key: int


class DriversResponse(BaseModel):
    drivers: list[DriverSummary]
    metadata: SourceMetadata


class TelemetrySample(BaseModel):
    timestamp: str
    timestamp_ms: int
    driver_number: int
    speed_kph: float | None = None
    throttle_percent: float | None = None
    brake_raw: int | None = None
    rpm: int | None = None
    gear: int | None = None
    drs_raw: int | None = None
    drs_label: str = "Unknown"
    source: str = "openf1"
    raw: dict[str, Any] = Field(default_factory=dict)


class TelemetryResponse(BaseModel):
    samples: list[TelemetrySample]
    available: bool
    metadata: SourceMetadata


class LocationSample(BaseModel):
    timestamp: str
    timestamp_ms: int
    driver_number: int
    x: float | None = None
    y: float | None = None
    z: float | None = None
    source: str = "openf1"


class LocationResponse(BaseModel):
    samples: list[LocationSample]
    available: bool
    coordinate_note: str = (
        "Approximate 3D Cartesian coordinates with an arbitrary origin; not GPS latitude/longitude or a surveyed racing line."
    )
    metadata: SourceMetadata


class LapSummary(BaseModel):
    lap_number: int
    driver_number: int
    date_start: str | None = None
    lap_duration: float | None = None
    duration_sector_1: float | None = None
    duration_sector_2: float | None = None
    duration_sector_3: float | None = None
    is_pit_out_lap: bool | None = None
    i1_speed: float | None = None
    i2_speed: float | None = None
    st_speed: float | None = None


class LapsResponse(BaseModel):
    laps: list[LapSummary]
    available: bool
    metadata: SourceMetadata


class RaceControlEvent(BaseModel):
    timestamp: str | None = None
    category: str | None = None
    flag: str | None = None
    scope: str | None = None
    sector: int | None = None
    driver_number: int | None = None
    lap_number: int | None = None
    message: str | None = None


class RaceControlResponse(BaseModel):
    events: list[RaceControlEvent]
    available: bool
    metadata: SourceMetadata


class StintSummary(BaseModel):
    stint_number: int | None = None
    driver_number: int
    compound: str | None = None
    lap_start: int | None = None
    lap_end: int | None = None
    tyre_age_at_start: int | None = None


class PitStopSummary(BaseModel):
    timestamp: str | None = None
    driver_number: int
    lap_number: int | None = None
    pit_duration: float | None = None


class SessionOverviewResponse(BaseModel):
    stints: list[StintSummary]
    pit_stops: list[PitStopSummary]
    metadata: SourceMetadata
