"""Tests for OpenF1Provider URL construction, error handling, and response parsing."""

from __future__ import annotations

import httpx
import pytest

from app.providers.openf1 import OpenF1Provider, UpstreamError


def test_build_url_encodes_params() -> None:
    provider = OpenF1Provider(base_url="https://api.openf1.org/v1/")
    url = provider.build_url("car_data", {"session_key": 9159, "driver_number": 55, "ignored": None})
    assert url == "https://api.openf1.org/v1/car_data?session_key=9159&driver_number=55"


@pytest.mark.asyncio
async def test_provider_handles_empty_array() -> None:
    transport = httpx.MockTransport(lambda _req: httpx.Response(200, json=[]))
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenF1Provider(client=client)
        result = await provider.get_car_data(9159, 55)
        assert result == []


@pytest.mark.asyncio
async def test_provider_handles_404_as_empty() -> None:
    transport = httpx.MockTransport(lambda _req: httpx.Response(404, json={"detail": "Not found"}))
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenF1Provider(client=client)
        result = await provider.get_location(9159, 55)
        assert result == []


@pytest.mark.asyncio
async def test_provider_handles_timeout() -> None:
    def raise_timeout(_req: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout("timed out")

    transport = httpx.MockTransport(raise_timeout)
    async with httpx.AsyncClient(transport=transport) as client:
        provider = OpenF1Provider(client=client)
        with pytest.raises(UpstreamError) as exc_info:
            await provider.get_meetings(2024)
        assert exc_info.value.code == "UPSTREAM_TIMEOUT"
        assert exc_info.value.status_code == 504
        assert exc_info.value.retryable is True


@pytest.mark.asyncio
async def test_provider_handles_500_and_malformed_json() -> None:
    transport_500 = httpx.MockTransport(lambda _req: httpx.Response(503, text="Service Unavailable"))
    async with httpx.AsyncClient(transport=transport_500) as client:
        provider = OpenF1Provider(client=client)
        with pytest.raises(UpstreamError) as exc_info:
            await provider.get_sessions(1228)
        assert exc_info.value.code == "UPSTREAM_UNAVAILABLE"

    transport_bad = httpx.MockTransport(lambda _req: httpx.Response(200, text="not json"))
    async with httpx.AsyncClient(transport=transport_bad) as client:
        provider = OpenF1Provider(client=client)
        with pytest.raises(UpstreamError) as exc_info:
            await provider.get_drivers(9159)
        assert exc_info.value.code == "UPSTREAM_MALFORMED"
