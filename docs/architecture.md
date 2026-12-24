# APEX LIVE — Architecture

## Overview

APEX LIVE is a two-tier web application for replaying historical Formula 1 telemetry from the OpenF1 API.

```text
Browser (Next.js App Router + TypeScript + ECharts)
        │
        │ HTTP GET (JSON)
        ▼
FastAPI Backend (Pydantic + HTTPX)
        │
        ├──► Local Cache (.cache/openf1/*.json + in-memory TTL)
        │
        ▼
OpenF1 Historical API (https://api.openf1.org/v1)
```

## Design Principles

1. **Historical Replay Only (V1):** The backend and frontend label all data as `HISTORICAL_REPLAY`. No WebSocket streaming is used in V1; a selected driver's session dataset is fetched once, cached, and replayed locally.
2. **Provider Abstraction:** `backend/app/providers/openf1.py` isolates all OpenF1 HTTP calls, query-parameter encoding, timeouts, and upstream error mapping. `backend/app/services/telemetry_service.py` handles caching, UTC timestamp parsing/sorting, and null-preserving normalisation. Route handlers in `backend/app/api/routes/telemetry.py` only call the service layer.
3. **Authoritative Playback Clock:** `frontend/hooks/usePlaybackEngine.ts` and `frontend/lib/playback-engine.ts` maintain a single `requestAnimationFrame` clock driven by UTC timestamp differences (`timestamp_ms`) and binary search (`findSampleIndexAtTime`). All KPI cards, ECharts cursors, and the approximate track-position canvas derive from this single clock.
4. **Honest Degradation:** Optional endpoints (`/api/location`, `/api/laps`, `/api/race-control`, `/api/session-overview`) never block core car telemetry if unavailable. Missing values remain `null` and render as `—` or `Unavailable`.
