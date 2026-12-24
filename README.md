# APEX LIVE — Motorsport Telemetry & Replay Dashboard

> A student-built motorsport data visualisation project using real historical Formula 1 timing and telemetry data.

APEX LIVE lets you choose a Formula 1 season, Grand Prix, session and driver, then explore recorded car telemetry through synchronised charts and a track-position replay. The goal is to make genuine racing data easier to understand while demonstrating full-stack development, Python data engineering, time-series visualisation and careful handling of external data.

**Important:** The first version is a **historical replay**, not a live F1 timing product. It replays real recorded measurements according to their original timestamps. It must never label replayed data as live race data.

---

## 1. What this project does

A user should be able to:

1. Select a season, Grand Prix and session.
2. Select a driver participating in that session.
3. Load genuine telemetry from OpenF1.
4. Press Play and watch the charts update in sync with the recorded timestamps.
5. Pause, resume, seek and change replay speed.
6. Inspect the approximate car position on a simple circuit plot when location data exists.
7. Compare laps and inspect session information where the source provides it.

### Main dashboard panels

- **Session selector:** season, event, session and driver.
- **Live-style replay header:** always displays a clear `HISTORICAL REPLAY` label in the first release.
- **Telemetry cards:** speed, throttle, brake, RPM, gear and DRS when available.
- **Synchronised time-series charts:** speed, throttle, brake, RPM and gear against session time.
- **Track-position view:** approximate X/Y position from the source location endpoint. It is not a surveyed circuit map or an exact racing line.
- **Replay controls:** play, pause, restart, timeline scrubber and 0.5× / 1× / 2× / 4× speed.
- **Session context:** driver/team identity, event, session, lap information and source timestamps.
- **Data quality state:** loading, unavailable, partial, stale or failed data must be shown honestly.

---

## 2. Data source and what “live” means here

### Primary source: OpenF1

- Documentation: <https://openf1.org/docs/>
- API base URL: `https://api.openf1.org/v1`
- OpenF1 states that historical data from 2023 onward is free and does not require authentication.
- OpenF1 states that real-time access requires a paid subscription.
- OpenF1 is an unofficial, community project and is not affiliated with Formula 1, FIA or the teams.
- The documented car-data sample rate is approximately 3.7 Hz. Actual data availability and spacing can vary by session and endpoint.

The first release uses historical data only. The dashboard can animate this historical data at adjustable playback speed, but it must clearly say **Historical Replay**. A paid real-time provider can be considered later through a separate data-provider adapter; it is not required for the MVP.

### OpenF1 endpoints to use

Use the official documentation as the source of truth for endpoint fields and filtering syntax.

| Endpoint | Purpose |
|---|---|
| `/meetings?year=YYYY` | List Grand Prix meetings for a season |
| `/sessions?meeting_key=...` | List sessions for a selected meeting |
| `/drivers?session_key=...` | Drivers and team metadata for a session |
| `/car_data?session_key=...&driver_number=...` | Speed, throttle, brake, RPM, gear, DRS and timestamps |
| `/location?session_key=...&driver_number=...` | Approximate X/Y/Z position samples |
| `/laps?session_key=...&driver_number=...` | Lap and sector timing information |
| `/position?session_key=...&driver_number=...` | Recorded race position changes |
| `/intervals?session_key=...&driver_number=...` | Recorded gaps/intervals where available |
| `/stints?session_key=...&driver_number=...` | Tyre compound and stint information where available |
| `/pit?session_key=...&driver_number=...` | Pit lane events where available |
| `/weather?session_key=...` | Session weather observations where available |
| `/race_control?session_key=...` | Flags, safety-car and race-control messages where available |

**Do not assume every endpoint returns data for every event, year, driver or session.** A missing optional endpoint must not prevent the core telemetry dashboard from working.

### Secondary source: FastF1 (optional later enhancement)

- Documentation: <https://docs.fastf1.dev/>
- Repository: <https://github.com/theOehrly/Fast-F1>

FastF1 is a Python library for historical Formula 1 data analysis. Keep it as a later optional provider or comparison tool. Do not make the first MVP depend on both OpenF1 and FastF1 at the same time. Start with one reliable ingestion path (OpenF1), then add FastF1 only after the initial application is tested.

---

## 3. Honest data rules

These rules are mandatory:

1. Never invent or randomly generate telemetry and present it as real data.
2. Never silently replace failed API results with mock values.
3. If a demo dataset is later included, it must be an actual downloaded sample with source, event, session and driver metadata, or it must be explicitly labelled `SIMULATED DEMO DATA`.
4. Always display the selected event, session, driver, data source and data mode.
5. Distinguish the original event timestamp from the local playback clock.
6. Missing values must remain missing. Do not convert missing telemetry to zero unless zero is the documented meaning of the field.
7. The location endpoint gives approximate 3D Cartesian coordinates. Its origin is arbitrary and it does not provide precise lateral placement on the track. Do not describe it as GPS latitude/longitude or a precise racing line.
8. Brake in OpenF1 car data is documented as a pressed/not-pressed value (commonly 100 or 0); do not describe it as a calibrated brake-pressure percentage.
9. DRS values are encoded states. Preserve the raw value and only show a friendly interpretation when the mapping is known. For unknown values, display `Unknown state`.
10. Keep raw source values available for debugging and traceability.

---

## 4. Suggested technology stack

The implementation can adjust these choices if there is a clear reason, but keep the first release simple and maintainable.

### Frontend

- Next.js (App Router)
- React
- TypeScript (strict mode)
- Tailwind CSS
- Apache ECharts for time-series charts
- SVG or Canvas for the approximate track-position plot
- A small icon library such as Lucide

### Backend

- Python 3.11 or newer, if supported by the installed environment
- FastAPI
- Pydantic models for validation
- HTTPX for outbound API requests
- Pandas/NumPy only where they simplify processing; do not use them unnecessarily for every request

### First-release storage

- Local filesystem cache for API responses, with a configurable cache directory.
- In-memory cache for frequently accessed metadata during a running process.
- No login or paid database is required for the MVP.
- Keep a clean repository/service boundary so PostgreSQL or Supabase can be added later if team accounts and shared workspaces become necessary.

### Development and quality

- Git and GitHub
- Pytest for backend tests
- Vitest or the project's chosen frontend test framework
- ESLint and TypeScript checks
- Docker Compose is optional; do not make Docker a blocker for local development.

---

## 5. High-level architecture

```text
Browser (Next.js + TypeScript)
        |
        | HTTP requests for session metadata and telemetry
        v
FastAPI backend
        |
        | Provider adapter + validation + normalisation
        v
OpenF1 historical API
        |
        v
Local cache (JSON files / memory)

Browser replay engine:
- receives a complete, timestamp-sorted telemetry sequence
- advances a playback clock
- derives the current telemetry snapshot
- updates all charts and the track marker from the same playback time
```

For historical playback, a WebSocket is not necessary in the MVP. Fetch the selected driver's session data once, cache it on the backend, then replay it locally in the browser. This avoids unnecessary polling and makes chart synchronisation easier. Consider WebSockets only if a genuine streaming provider is integrated later.

---

## 6. Repository structure (suggested)

```text
apex-live/
├── frontend/
│   ├── app/
│   ├── components/
│   │   ├── dashboard/
│   │   ├── charts/
│   │   ├── replay/
│   │   ├── track-map/
│   │   └── selectors/
│   ├── hooks/
│   ├── lib/
│   │   ├── api-client.ts
│   │   ├── playback-engine.ts
│   │   └── formatters.ts
│   ├── types/
│   └── public/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── api/routes/
│   │   ├── providers/openf1.py
│   │   ├── services/
│   │   ├── models/
│   │   └── core/config.py
│   ├── tests/
│   ├── requirements.txt
│   └── .env.example
├── docs/
│   ├── architecture.md
│   └── data-dictionary.md
├── .gitignore
├── README.md
└── ANTIGRAVITY_BUILD_PROMPT.md
```

The agent may adjust the structure to fit the existing workspace, but it must keep frontend, backend, provider integration, playback logic and tests clearly separated.

---

## 7. Core user flow

1. User opens the dashboard.
2. Frontend requests available seasons or meetings from the backend.
3. User selects a season.
4. Frontend loads meetings for that season.
5. User selects a Grand Prix.
6. Frontend loads sessions for that meeting.
7. User selects a session.
8. Frontend loads the participating drivers.
9. User selects a driver.
10. Backend fetches the driver's car telemetry and optional location/lap data from OpenF1.
11. Backend validates, sorts and normalises data, then returns it with source metadata.
12. User presses Play. The browser replay engine advances through original timestamps and updates all charts and the position marker in sync.

### Replay controls

- Play and pause
- Restart
- Seek/scrub to a point in the recording
- Playback speeds: 0.5×, 1×, 2× and 4×
- Current replay timestamp
- Elapsed and total replay duration
- Optional keyboard shortcuts, with accessible labels

The replay clock must be based on timestamp differences, not a fixed assumption that every data point arrives at the same interval. Use `requestAnimationFrame` for visual updates or a carefully managed timer. Clean up timers/animation frames on unmount and when the selected session changes.

---

## 8. Backend API contract (internal application API)

These are suggested application endpoints. They are **not** OpenF1 endpoints.

| Method | Route | Purpose |
|---|---|---|
| GET | `/api/health` | Health check and provider status |
| GET | `/api/seasons` | Years available through the configured provider, or a documented supported range |
| GET | `/api/meetings?year=2025` | Meetings for a season |
| GET | `/api/sessions?meeting_key=...` | Sessions for a meeting |
| GET | `/api/drivers?session_key=...` | Drivers for a session |
| GET | `/api/telemetry?session_key=...&driver_number=...` | Normalised car telemetry |
| GET | `/api/location?session_key=...&driver_number=...` | Approximate position samples |
| GET | `/api/laps?session_key=...&driver_number=...` | Lap and sector data |
| GET | `/api/race-control?session_key=...` | Race-control messages |
| GET | `/api/session-overview?session_key=...` | Optional combined session summary |

Every response should be typed and documented. For large responses, consider date/time filtering or server-side pagination only if supported correctly by the source. Do not invent unsupported OpenF1 parameters.

### Normalised telemetry record

```json
{
  "timestamp": "2023-09-15T13:08:19.923Z",
  "driver_number": 55,
  "speed_kph": 315,
  "throttle_percent": 99,
  "brake_raw": 0,
  "rpm": 11141,
  "gear": 8,
  "drs_raw": 12,
  "source": "openf1"
}
```

This is an example of the application's normalised shape, not a promise that every source row contains all fields. Optional values must be nullable.

### Error response shape

Use consistent, user-safe errors, for example:

```json
{
  "error": {
    "code": "UPSTREAM_UNAVAILABLE",
    "message": "The telemetry provider is temporarily unavailable.",
    "retryable": true
  }
}
```

Do not expose stack traces or secrets to the browser.

---

## 9. Performance and reliability requirements

- Fetch data on selection, not on every chart animation frame.
- Cache historical responses by endpoint and query parameters.
- Use sensible HTTP timeouts and handle non-200 responses.
- Handle empty arrays, missing fields, null values and irregular timestamps.
- Sort telemetry by parsed UTC timestamp before returning it.
- Avoid duplicate fetches when users rapidly change selectors.
- Cancel obsolete frontend requests when possible.
- Keep chart rendering efficient; do not re-create every chart instance on every playback tick.
- Use a single playback state as the source of truth for all panels.
- Avoid storing a full copy of the entire telemetry array in React state on every frame.
- Show loading, empty, error and partial-data states.
- Provide a retry action for recoverable provider errors.
- Keep the UI usable on desktop and tablet widths; support smaller screens gracefully.
- Respect the provider's usage guidance. Do not hammer the API or repeatedly download the same session.

---

## 10. Testing and acceptance checklist

The MVP is not complete merely because the homepage renders. It is complete when the following work:

### Data integration

- [ ] Backend health endpoint works.
- [ ] Meetings can be loaded for a chosen year.
- [ ] Sessions can be loaded for a selected meeting.
- [ ] Drivers can be loaded for a selected session.
- [ ] Telemetry can be loaded for a selected driver and session.
- [ ] Data source and event/session metadata are visible.
- [ ] Empty or unavailable optional location/lap data does not break telemetry.
- [ ] Provider errors are handled without fabricated replacement data.

### Replay

- [ ] Play starts at the correct timestamp.
- [ ] Pause stops the replay clock.
- [ ] Resume continues from the paused position.
- [ ] Restart returns to the beginning.
- [ ] Scrubbing updates all panels consistently.
- [ ] Playback speed changes work.
- [ ] Charts and track marker are synchronised to one replay time.
- [ ] Selecting a new driver/session resets the previous replay state.
- [ ] Replay reaches the end and displays a completed state.

### Visualisation and quality

- [ ] Speed, throttle, brake, RPM and gear show correct units/labels.
- [ ] Null values are shown as gaps or unavailable values, not fabricated zeros.
- [ ] Approximate position plot is labelled clearly and does not claim GPS precision.
- [ ] Layout is responsive and readable.
- [ ] No console errors or avoidable React warnings remain.
- [ ] Backend tests and frontend lint/type checks pass.
- [ ] README setup instructions work on a clean local environment.

---

## 11. Local development setup

The exact commands may change slightly based on the package versions created by the implementation agent. Keep them accurate in the final README.

### Prerequisites

- Node.js LTS and npm
- Python 3.11+
- Git

### Start the backend

```bash
cd backend
python -m venv .venv
```

Windows PowerShell:

```powershell
.venv\Scripts\Activate.ps1
```

macOS/Linux:

```bash
source .venv/bin/activate
```

Install dependencies and run the API:

```bash
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend health check:

```text
http://localhost:8000/api/health
```

### Start the frontend

Open a second terminal:

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

Run:

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

If the agent chooses a different folder layout or port, it must update these instructions to match the actual implementation.

---

## 12. Environment variables

Keep secrets out of Git. The historical OpenF1 endpoints used by this MVP do not require an API key according to the OpenF1 documentation.

Example backend `.env.example`:

```env
APP_ENV=development
OPENF1_BASE_URL=https://api.openf1.org/v1
CACHE_DIR=.cache/openf1
CACHE_TTL_SECONDS=86400
HTTP_TIMEOUT_SECONDS=20
FRONTEND_ORIGIN=http://localhost:3000
```

Example frontend `.env.example` or setup note:

```env
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000
```

Never place private server secrets in `NEXT_PUBLIC_` variables.

---

## 13. Project scope and future roadmap

### V1 — Historical telemetry replay (build this first)

- OpenF1 historical data only
- Session and driver selection
- Telemetry cards and synchronised charts
- Playback controls
- Approximate track-position replay when location data exists
- Source labels and error/empty states
- Local caching

### V1.1 — Better analysis

- Lap selection and lap comparison
- Driver comparison
- Sector analysis
- Tyre stint and pit-stop context
- Race-control timeline
- Export a session summary as CSV or JSON

### V2 — Formula Student support

- Upload team-provided CSV files
- Configurable column mapping
- Unit selection and conversion
- Generic vehicle telemetry schema
- Team-specific data validation
- Private local workspace or authenticated team workspace (only when needed)

### V3 — Optional genuine live provider

- Add a separate provider adapter for a source that explicitly grants real-time access.
- Keep historical replay and real-time streaming as different modes.
- Display provider, session status, last update time and connection state.
- Do not claim that free historical OpenF1 access supplies free live data.

---

## 14. Branding, attribution and responsible use

- Use the original **APEX LIVE** product name and an original motorsport-inspired visual identity.
- Do not copy the official F1 logo, team logos, broadcast graphics or copyrighted imagery.
- Do not imply endorsement by Formula 1, FIA, OpenF1 or any racing team.
- Include an About/Data Sources note that OpenF1 is unofficial and that the application is an independent educational project.
- Link to OpenF1 documentation and acknowledge the data source.
- Review the data provider's current terms and usage guidance before public or commercial deployment.
- This is a data visualisation and educational tool, not a vehicle-control or safety-critical system.

Suggested disclaimer:

> APEX LIVE is an independent educational motorsport analytics project. It is not affiliated with or endorsed by Formula 1, FIA, OpenF1 or any racing team. Historical telemetry is provided by OpenF1 and is displayed for educational and analytical purposes. Data availability and accuracy depend on the upstream source.

---

## 15. Useful links

- OpenF1 documentation: <https://openf1.org/docs/>
- OpenF1 project: <https://openf1.org/>
- FastF1 documentation: <https://docs.fastf1.dev/>
- FastF1 repository: <https://github.com/theOehrly/Fast-F1>
- Next.js documentation: <https://nextjs.org/docs>
- FastAPI documentation: <https://fastapi.tiangolo.com/>
- Apache ECharts: <https://echarts.apache.org/en/index.html>

---

## 16. Development principle

Build a small, dependable product before adding complexity. The first proof of success is simple:

**Select a real historical F1 session → select a driver → load authentic telemetry → press Play → watch every chart and the approximate position marker update together using the original timestamps.**

Everything else comes after this works reliably.
