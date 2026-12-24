"""Tests for TelemetryService normalisation, sorting, null preservation, and caching."""

from __future__ import annotations

from pathlib import Path
from typing import Any
import pytest

from app.providers.openf1 import OpenF1Provider, UpstreamError
from app.services.cache import LocalCache
from app.services.telemetry_service import TelemetryService


class FakeProvider(OpenF1Provider):
    def __init__(self) -> None:
        super().__init__()
        self.calls: list[str] = []
        self.fail_location = False

    async def get_car_data(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
        self.calls.append(f"car_data:{session_key}:{driver_number}")
        return [
            # Out of order + duplicate timestamp + null fields + unknown DRS
            {
                "date": "2024-03-02T15:00:02.000000+00:00",
                "driver_number": driver_number,
                "speed": 280,
                "throttle": 100,
                "brake": 0,
                "rpm": 11500,
                "n_gear": 7,
                "drs": 12,
            },
            {
                "date": "2024-03-02T15:00:01.000000+00:00",
                "driver_number": driver_number,
                "speed": None,
                "throttle": None,
                "brake": None,
                "rpm": None,
                "n_gear": None,
                "drs": 99,
            },
            {
                "date": "2024-03-02T15:00:01.000000+00:00",
                "driver_number": driver_number,
                "speed": 250,
                "throttle": 85,
                "brake": 0,
                "rpm": 10800,
                "n_gear": 6,
                "drs": 99,
            },
            # Malformed row (bad date) should be skipped
            {
                "date": "not-a-timestamp",
                "driver_number": driver_number,
                "speed": 999,
            },
        ]

    async def get_location(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
        self.calls.append(f"location:{session_key}:{driver_number}")
        if self.fail_location:
            raise UpstreamError("UPSTREAM_UNAVAILABLE", "down")
        return []


@pytest.mark.asyncio
async def test_telemetry_normalisation_sorting_and_cache(tmp_path: Path) -> None:
    provider = FakeProvider()
    cache = LocalCache(cache_dir=tmp_path, ttl_seconds=3600)
    service = TelemetryService(provider=provider, cache=cache)

    resp1 = await service.get_telemetry(9159, 55)
    assert resp1.available is True
    assert resp1.metadata.cache_hit is False
    assert resp1.metadata.record_count == 2
    assert resp1.samples[0].timestamp == "2024-03-02T15:00:01Z"
    assert resp1.samples[0].speed_kph == 250.0
    assert resp1.samples[0].drs_raw == 99
    assert resp1.samples[0].drs_label == "Unknown"
    assert resp1.samples[1].timestamp == "2024-03-02T15:00:02Z"
    assert resp1.samples[1].drs_label == "Active / On"

    # Second call should hit cache without calling provider again
    resp2 = await service.get_telemetry(9159, 55)
    assert resp2.metadata.cache_hit is True
    assert len(provider.calls) == 1


@pytest.mark.asyncio
async def test_null_fields_are_not_converted_to_zero(tmp_path: Path) -> None:
    class NullProvider(OpenF1Provider):
        async def get_car_data(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
            return [
                {
                    "date": "2024-03-02T15:00:01Z",
                    "driver_number": driver_number,
                    "speed": None,
                    "throttle": None,
                    "brake": None,
                    "rpm": None,
                    "n_gear": None,
                    "drs": None,
                }
            ]

    service = TelemetryService(provider=NullProvider(), cache=LocalCache(tmp_path, 3600))
    resp = await service.get_telemetry(9159, 1)
    sample = resp.samples[0]
    assert sample.speed_kph is None
    assert sample.throttle_percent is None
    assert sample.brake_raw is None
    assert sample.rpm is None
    assert sample.gear is None
    assert sample.drs_raw is None
    assert sample.drs_label == "Unknown"


@pytest.mark.asyncio
async def test_optional_location_unavailable_returns_gracefully(tmp_path: Path) -> None:
    provider = FakeProvider()
    provider.fail_location = True
    service = TelemetryService(provider=provider, cache=LocalCache(tmp_path, 3600))
    resp = await service.get_location(9159, 55)
    assert resp.available is False
    assert resp.samples == []
