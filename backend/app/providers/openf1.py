"""OpenF1 HTTP provider adapter.

Handles outbound requests to OpenF1 historical endpoints with strict timeouts,
query-parameter encoding, and structured upstream error mapping.
"""

from __future__ import annotations

from typing import Any
from urllib.parse import urlencode
import httpx


class UpstreamError(Exception):
    """Raised when the upstream telemetry provider fails or returns invalid data."""

    def __init__(
        self,
        code: str,
        message: str,
        *,
        status_code: int = 502,
        retryable: bool = True,
    ) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code
        self.retryable = retryable


class OpenF1Provider:
    """Async client for OpenF1 v1 historical endpoints."""

    def __init__(
        self,
        base_url: str = "https://api.openf1.org/v1",
        timeout_seconds: float = 20.0,
        client: httpx.AsyncClient | None = None,
    ) -> None:
        self.base_url = base_url.rstrip("/")
        self.timeout_seconds = timeout_seconds
        self._external_client = client

    def build_url(self, endpoint: str, params: dict[str, Any] | None = None) -> str:
        """Construct a properly URL-encoded OpenF1 endpoint URL."""
        clean_endpoint = endpoint.lstrip("/")
        url = f"{self.base_url}/{clean_endpoint}"
        if not params:
            return url
        filtered = {k: v for k, v in params.items() if v is not None}
        if not filtered:
            return url
        return f"{url}?{urlencode(filtered)}"

    async def _get(self, endpoint: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        url = self.build_url(endpoint, params)
        try:
            if self._external_client is not None:
                response = await self._external_client.get(url, timeout=self.timeout_seconds)
            else:
                async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                    response = await client.get(url)
        except httpx.TimeoutException as exc:
            raise UpstreamError(
                "UPSTREAM_TIMEOUT",
                "The telemetry provider timed out while responding.",
                status_code=504,
                retryable=True,
            ) from exc
        except httpx.RequestError as exc:
            raise UpstreamError(
                "UPSTREAM_UNAVAILABLE",
                "Could not reach the telemetry provider.",
                status_code=502,
                retryable=True,
            ) from exc

        if response.status_code == 429:
            raise UpstreamError(
                "UPSTREAM_RATE_LIMITED",
                "The telemetry provider rate limit was reached. Please retry shortly.",
                status_code=429,
                retryable=True,
            )
        if response.status_code == 404:
            # OpenF1 may return 404 when no matching records exist for some queries
            return []
        if response.status_code >= 500:
            raise UpstreamError(
                "UPSTREAM_UNAVAILABLE",
                "The telemetry provider is temporarily unavailable.",
                status_code=502,
                retryable=True,
            )
        if response.status_code >= 400:
            raise UpstreamError(
                "UPSTREAM_BAD_REQUEST",
                "The telemetry provider rejected the request parameters.",
                status_code=400,
                retryable=False,
            )

        try:
            payload = response.json()
        except ValueError as exc:
            raise UpstreamError(
                "UPSTREAM_MALFORMED",
                "The telemetry provider returned malformed JSON.",
                status_code=502,
                retryable=True,
            ) from exc

        if not isinstance(payload, list):
            raise UpstreamError(
                "UPSTREAM_MALFORMED",
                "Unexpected response format from the telemetry provider.",
                status_code=502,
                retryable=True,
            )

        return [row for row in payload if isinstance(row, dict)]

    async def get_meetings(self, year: int) -> list[dict[str, Any]]:
        return await self._get("meetings", {"year": year})

    async def get_sessions(self, meeting_key: int) -> list[dict[str, Any]]:
        return await self._get("sessions", {"meeting_key": meeting_key})

    async def get_drivers(self, session_key: int) -> list[dict[str, Any]]:
        return await self._get("drivers", {"session_key": session_key})

    async def get_car_data(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
        return await self._get(
            "car_data",
            {"session_key": session_key, "driver_number": driver_number},
        )

    async def get_location(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
        return await self._get(
            "location",
            {"session_key": session_key, "driver_number": driver_number},
        )

    async def get_laps(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
        return await self._get(
            "laps",
            {"session_key": session_key, "driver_number": driver_number},
        )

    async def get_race_control(self, session_key: int) -> list[dict[str, Any]]:
        return await self._get("race_control", {"session_key": session_key})

    async def get_stints(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
        return await self._get(
            "stints",
            {"session_key": session_key, "driver_number": driver_number},
        )

    async def get_pit(self, session_key: int, driver_number: int) -> list[dict[str, Any]]:
        return await self._get(
            "pit",
            {"session_key": session_key, "driver_number": driver_number},
        )
