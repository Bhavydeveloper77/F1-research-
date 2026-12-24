"""API route tests using FastAPI TestClient."""

from __future__ import annotations

from pathlib import Path
from fastapi.testclient import TestClient

from app.api.routes.telemetry import get_telemetry_service
from app.main import create_app
from app.providers.openf1 import OpenF1Provider, UpstreamError
from app.services.cache import LocalCache
from app.services.telemetry_service import TelemetryService


class StubOpenF1Provider(OpenF1Provider):
    def __init__(self, should_fail: bool = False) -> None:
        super().__init__()
        self.should_fail = should_fail

    async def get_meetings(self, year: int):
        if self.should_fail:
            raise UpstreamError("UPSTREAM_UNAVAILABLE", "The telemetry provider is temporarily unavailable.")
        return [
            {
                "meeting_key": 1229,
                "meeting_name": "Bahrain Grand Prix",
                "location": "Sakhir",
                "country_name": "Bahrain",
                "year": year,
                "date_start": "2024-02-29T11:30:00+00:00",
            }
        ]


def test_health_endpoint() -> None:
    app = create_app()
    client = TestClient(app)
    res = client.get("/api/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "ok"
    assert body["data_mode"] == "HISTORICAL_REPLAY"


def test_seasons_endpoint() -> None:
    app = create_app()
    client = TestClient(app)
    res = client.get("/api/seasons")
    assert res.status_code == 200
    body = res.json()
    assert 2023 in body["seasons"]
    assert body["metadata"]["is_historical"] is True


def test_meetings_success_and_upstream_error_shape(tmp_path: Path) -> None:
    app = create_app()
    app.dependency_overrides[get_telemetry_service] = lambda: TelemetryService(
        provider=StubOpenF1Provider(should_fail=False),
        cache=LocalCache(tmp_path, 3600),
    )
    client = TestClient(app)
    res = client.get("/api/meetings?year=2024")
    assert res.status_code == 200
    assert res.json()["meetings"][0]["meeting_name"] == "Bahrain Grand Prix"

    app.dependency_overrides[get_telemetry_service] = lambda: TelemetryService(
        provider=StubOpenF1Provider(should_fail=True),
        cache=LocalCache(tmp_path / "fail", 3600),
    )
    err_res = client.get("/api/meetings?year=2024")
    assert err_res.status_code == 502
    assert err_res.json() == {
        "error": {
            "code": "UPSTREAM_UNAVAILABLE",
            "message": "The telemetry provider is temporarily unavailable.",
            "retryable": True,
        }
    }
