"""Telemetry service layer: caching, validation, UTC sorting, and normalisation."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.models.telemetry import (
    DriverSummary,
    DriversResponse,
    LapSummary,
    LapsResponse,
    LocationResponse,
    LocationSample,
    MeetingSummary,
    MeetingsResponse,
    PitStopSummary,
    RaceControlEvent,
    RaceControlResponse,
    SeasonsResponse,
    SessionOverviewResponse,
    SessionSummary,
    SessionsResponse,
    SourceMetadata,
    StintSummary,
    TelemetryResponse,
    TelemetrySample,
)
from app.providers.openf1 import OpenF1Provider, UpstreamError
from app.services.cache import LocalCache

# Documented OpenF1 DRS status codes only; all other values remain "Unknown".
DRS_LABELS: dict[int, str] = {
    0: "Off / Closed",
    1: "Off / Closed",
    8: "Eligible / Detected",
    10: "Active / On",
    12: "Active / On",
    14: "Active / On",
}


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def parse_utc_timestamp(value: Any) -> tuple[str, int] | None:
    """Parse an ISO-8601 timestamp into (UTC ISO string, epoch milliseconds)."""
    if not isinstance(value, str) or not value.strip():
        return None
    raw = value.strip()
    if raw.endswith("Z"):
        raw = raw[:-1] + "+00:00"
    try:
        dt = datetime.fromisoformat(raw)
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    else:
        dt = dt.astimezone(timezone.utc)
    iso = dt.isoformat().replace("+00:00", "Z")
    ms = int(dt.timestamp() * 1000)
    return iso, ms


def _to_int(value: Any) -> int | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        return int(value)
    except (ValueError, TypeError):
        return None


def _to_float(value: Any) -> float | None:
    if value is None or isinstance(value, bool):
        return None
    try:
        return float(value)
    except (ValueError, TypeError):
        return None


def map_drs_label(drs_raw: int | None) -> str:
    if drs_raw is None:
        return "Unknown"
    return DRS_LABELS.get(drs_raw, "Unknown")


class TelemetryService:
    """Coordinates OpenF1 provider calls, caching, and data normalisation."""

    def __init__(self, provider: OpenF1Provider, cache: LocalCache) -> None:
        self.provider = provider
        self.cache = cache

    async def _cached_fetch(
        self,
        cache_key: str,
        fetcher: Any,
    ) -> tuple[list[dict[str, Any]], bool]:
        hit, cached = self.cache.get(cache_key)
        if hit and isinstance(cached, list):
            return cached, True
        data = await fetcher()
        self.cache.set(cache_key, data)
        return data, False

    def get_seasons(self) -> SeasonsResponse:
        # OpenF1 provides free historical data from 2023 onward.
        current_year = datetime.now(timezone.utc).year
        seasons = list(range(current_year, 2022, -1))
        return SeasonsResponse(
            seasons=seasons,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                record_count=len(seasons),
                note="OpenF1 historical data is documented as available from 2023 onward.",
            ),
        )

    async def get_meetings(self, year: int) -> MeetingsResponse:
        rows, cache_hit = await self._cached_fetch(
            f"meetings:{year}",
            lambda: self.provider.get_meetings(year),
        )
        meetings: list[MeetingSummary] = []
        for row in rows:
            m_key = _to_int(row.get("meeting_key"))
            name = row.get("meeting_name")
            if m_key is None or not isinstance(name, str) or not name.strip():
                continue
            meetings.append(
                MeetingSummary(
                    meeting_key=m_key,
                    meeting_name=name,
                    meeting_official_name=row.get("meeting_official_name"),
                    location=row.get("location"),
                    country_name=row.get("country_name"),
                    country_code=row.get("country_code"),
                    circuit_short_name=row.get("circuit_short_name"),
                    year=_to_int(row.get("year")) or year,
                    date_start=row.get("date_start"),
                )
            )
        meetings.sort(key=lambda m: m.date_start or "")
        return MeetingsResponse(
            meetings=meetings,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                cache_hit=cache_hit,
                year=year,
                record_count=len(meetings),
            ),
        )

    async def get_sessions(self, meeting_key: int) -> SessionsResponse:
        rows, cache_hit = await self._cached_fetch(
            f"sessions:{meeting_key}",
            lambda: self.provider.get_sessions(meeting_key),
        )
        sessions: list[SessionSummary] = []
        for row in rows:
            s_key = _to_int(row.get("session_key"))
            name = row.get("session_name")
            if s_key is None or not isinstance(name, str) or not name.strip():
                continue
            sessions.append(
                SessionSummary(
                    session_key=s_key,
                    meeting_key=_to_int(row.get("meeting_key")) or meeting_key,
                    session_name=name,
                    session_type=row.get("session_type"),
                    date_start=row.get("date_start"),
                    date_end=row.get("date_end"),
                    gmt_offset=row.get("gmt_offset"),
                    country_name=row.get("country_name"),
                    circuit_short_name=row.get("circuit_short_name"),
                    year=_to_int(row.get("year")),
                )
            )
        sessions.sort(key=lambda s: s.date_start or "")
        return SessionsResponse(
            sessions=sessions,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                cache_hit=cache_hit,
                meeting_key=meeting_key,
                record_count=len(sessions),
            ),
        )

    async def get_drivers(self, session_key: int) -> DriversResponse:
        rows, cache_hit = await self._cached_fetch(
            f"drivers:{session_key}",
            lambda: self.provider.get_drivers(session_key),
        )
        drivers_by_num: dict[int, DriverSummary] = {}
        for row in rows:
            num = _to_int(row.get("driver_number"))
            if num is None:
                continue
            drivers_by_num[num] = DriverSummary(
                driver_number=num,
                broadcast_name=row.get("broadcast_name"),
                full_name=row.get("full_name"),
                name_acronym=row.get("name_acronym"),
                team_name=row.get("team_name"),
                team_colour=row.get("team_colour"),
                country_code=row.get("country_code"),
                session_key=session_key,
            )
        drivers = sorted(drivers_by_num.values(), key=lambda d: d.driver_number)
        return DriversResponse(
            drivers=drivers,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                cache_hit=cache_hit,
                session_key=session_key,
                record_count=len(drivers),
            ),
        )

    async def get_telemetry(self, session_key: int, driver_number: int) -> TelemetryResponse:
        rows, cache_hit = await self._cached_fetch(
            f"car_data:{session_key}:{driver_number}",
            lambda: self.provider.get_car_data(session_key, driver_number),
        )
        samples_by_ts: dict[int, TelemetrySample] = {}
        for row in rows:
            parsed = parse_utc_timestamp(row.get("date"))
            if parsed is None:
                continue
            iso_ts, ts_ms = parsed
            drv = _to_int(row.get("driver_number")) or driver_number
            drs_raw = _to_int(row.get("drs"))
            samples_by_ts[ts_ms] = TelemetrySample(
                timestamp=iso_ts,
                timestamp_ms=ts_ms,
                driver_number=drv,
                speed_kph=_to_float(row.get("speed")),
                throttle_percent=_to_float(row.get("throttle")),
                brake_raw=_to_int(row.get("brake")),
                rpm=_to_int(row.get("rpm")),
                gear=_to_int(row.get("n_gear")),
                drs_raw=drs_raw,
                drs_label=map_drs_label(drs_raw),
                source="openf1",
                raw=row,
            )
        samples = [samples_by_ts[k] for k in sorted(samples_by_ts.keys())]
        return TelemetryResponse(
            samples=samples,
            available=len(samples) > 0,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                cache_hit=cache_hit,
                session_key=session_key,
                driver_number=driver_number,
                record_count=len(samples),
            ),
        )

    async def get_location(self, session_key: int, driver_number: int) -> LocationResponse:
        try:
            rows, cache_hit = await self._cached_fetch(
                f"location:{session_key}:{driver_number}",
                lambda: self.provider.get_location(session_key, driver_number),
            )
        except UpstreamError:
            # Optional endpoint: degrade honestly if unavailable
            return LocationResponse(
                samples=[],
                available=False,
                metadata=SourceMetadata(
                    retrieved_at=utc_now_iso(),
                    cache_hit=False,
                    session_key=session_key,
                    driver_number=driver_number,
                    record_count=0,
                    note="Location endpoint unavailable for this session.",
                ),
            )

        samples_by_ts: dict[int, LocationSample] = {}
        for row in rows:
            parsed = parse_utc_timestamp(row.get("date"))
            if parsed is None:
                continue
            iso_ts, ts_ms = parsed
            x = _to_float(row.get("x"))
            y = _to_float(row.get("y"))
            z = _to_float(row.get("z"))
            if x is None and y is None:
                continue
            samples_by_ts[ts_ms] = LocationSample(
                timestamp=iso_ts,
                timestamp_ms=ts_ms,
                driver_number=_to_int(row.get("driver_number")) or driver_number,
                x=x,
                y=y,
                z=z,
                source="openf1",
            )
        samples = [samples_by_ts[k] for k in sorted(samples_by_ts.keys())]
        return LocationResponse(
            samples=samples,
            available=len(samples) > 0,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                cache_hit=cache_hit,
                session_key=session_key,
                driver_number=driver_number,
                record_count=len(samples),
            ),
        )

    async def get_laps(self, session_key: int, driver_number: int) -> LapsResponse:
        try:
            rows, cache_hit = await self._cached_fetch(
                f"laps:{session_key}:{driver_number}",
                lambda: self.provider.get_laps(session_key, driver_number),
            )
        except UpstreamError:
            return LapsResponse(
                laps=[],
                available=False,
                metadata=SourceMetadata(
                    retrieved_at=utc_now_iso(),
                    cache_hit=False,
                    session_key=session_key,
                    driver_number=driver_number,
                    record_count=0,
                    note="Lap timing unavailable for this session.",
                ),
            )

        laps: list[LapSummary] = []
        for row in rows:
            lap_num = _to_int(row.get("lap_number"))
            if lap_num is None:
                continue
            parsed = parse_utc_timestamp(row.get("date_start"))
            laps.append(
                LapSummary(
                    lap_number=lap_num,
                    driver_number=_to_int(row.get("driver_number")) or driver_number,
                    date_start=parsed[0] if parsed else None,
                    lap_duration=_to_float(row.get("lap_duration")),
                    duration_sector_1=_to_float(row.get("duration_sector_1")),
                    duration_sector_2=_to_float(row.get("duration_sector_2")),
                    duration_sector_3=_to_float(row.get("duration_sector_3")),
                    is_pit_out_lap=row.get("is_pit_out_lap") if isinstance(row.get("is_pit_out_lap"), bool) else None,
                    i1_speed=_to_float(row.get("i1_speed")),
                    i2_speed=_to_float(row.get("i2_speed")),
                    st_speed=_to_float(row.get("st_speed")),
                )
            )
        laps.sort(key=lambda l: l.lap_number)
        return LapsResponse(
            laps=laps,
            available=len(laps) > 0,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                cache_hit=cache_hit,
                session_key=session_key,
                driver_number=driver_number,
                record_count=len(laps),
            ),
        )

    async def get_race_control(self, session_key: int) -> RaceControlResponse:
        try:
            rows, cache_hit = await self._cached_fetch(
                f"race_control:{session_key}",
                lambda: self.provider.get_race_control(session_key),
            )
        except UpstreamError:
            return RaceControlResponse(
                events=[],
                available=False,
                metadata=SourceMetadata(
                    retrieved_at=utc_now_iso(),
                    cache_hit=False,
                    session_key=session_key,
                    record_count=0,
                    note="Race control messages unavailable for this session.",
                ),
            )

        events: list[RaceControlEvent] = []
        for row in rows:
            parsed = parse_utc_timestamp(row.get("date"))
            events.append(
                RaceControlEvent(
                    timestamp=parsed[0] if parsed else None,
                    category=row.get("category"),
                    flag=row.get("flag"),
                    scope=row.get("scope"),
                    sector=_to_int(row.get("sector")),
                    driver_number=_to_int(row.get("driver_number")),
                    lap_number=_to_int(row.get("lap_number")),
                    message=row.get("message"),
                )
            )
        events.sort(key=lambda e: e.timestamp or "")
        return RaceControlResponse(
            events=events,
            available=len(events) > 0,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                cache_hit=cache_hit,
                session_key=session_key,
                record_count=len(events),
            ),
        )

    async def get_session_overview(
        self,
        session_key: int,
        driver_number: int | None = None,
    ) -> SessionOverviewResponse:
        stints: list[StintSummary] = []
        pit_stops: list[PitStopSummary] = []
        if driver_number is not None:
            try:
                stint_rows, _ = await self._cached_fetch(
                    f"stints:{session_key}:{driver_number}",
                    lambda: self.provider.get_stints(session_key, driver_number),
                )
                for row in stint_rows:
                    stints.append(
                        StintSummary(
                            stint_number=_to_int(row.get("stint_number")),
                            driver_number=_to_int(row.get("driver_number")) or driver_number,
                            compound=row.get("compound"),
                            lap_start=_to_int(row.get("lap_start")),
                            lap_end=_to_int(row.get("lap_end")),
                            tyre_age_at_start=_to_int(row.get("tyre_age_at_start")),
                        )
                    )
            except UpstreamError:
                pass

            try:
                pit_rows, _ = await self._cached_fetch(
                    f"pit:{session_key}:{driver_number}",
                    lambda: self.provider.get_pit(session_key, driver_number),
                )
                for row in pit_rows:
                    parsed = parse_utc_timestamp(row.get("date"))
                    pit_stops.append(
                        PitStopSummary(
                            timestamp=parsed[0] if parsed else None,
                            driver_number=_to_int(row.get("driver_number")) or driver_number,
                            lap_number=_to_int(row.get("lap_number")),
                            pit_duration=_to_float(row.get("pit_duration")),
                        )
                    )
            except UpstreamError:
                pass

        return SessionOverviewResponse(
            stints=stints,
            pit_stops=pit_stops,
            metadata=SourceMetadata(
                retrieved_at=utc_now_iso(),
                session_key=session_key,
                driver_number=driver_number,
                record_count=len(stints) + len(pit_stops),
            ),
        )
