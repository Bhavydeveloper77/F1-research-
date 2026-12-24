# APEX LIVE — Data Dictionary

All telemetry and timing fields originate from OpenF1 (`https://api.openf1.org/v1`) and are normalised by the FastAPI backend.

## Normalised Car Telemetry (`GET /api/telemetry`)

| Field | Type | Unit / Format | Nullable | Notes & Limitations |
|---|---|---|---|---|
| `timestamp` | `string` | UTC ISO 8601 (`...Z`) | No | Parsed from OpenF1 `date`; sorted ascending. |
| `timestamp_ms` | `integer` | Epoch milliseconds (UTC) | No | Used by the browser playback clock for binary search. |
| `driver_number` | `integer` | Car number | No | Driver identifier within the session. |
| `speed_kph` | `number \| null` | km/h | Yes | Preserved as `null` when omitted by OpenF1. |
| `throttle_percent` | `number \| null` | % (0–100) | Yes | Preserved as `null` when omitted. |
| `brake_raw` | `integer \| null` | Raw indicator (0 / 100) | Yes | Pressed/not-pressed indicator, **not** calibrated brake pressure. |
| `rpm` | `integer \| null` | Revolutions per minute | Yes | Preserved as `null` when omitted. |
| `gear` | `integer \| null` | Discrete gear (`0` = Neutral) | Yes | Mapped from OpenF1 `n_gear`. |
| `drs_raw` | `integer \| null` | Raw encoded integer | Yes | Preserved verbatim from OpenF1 `drs`. |
| `drs_label` | `string` | Friendly label | No | `0`/`1` → `Off / Closed`, `8` → `Eligible / Detected`, `10`/`12`/`14` → `Active / On`, all others or `null` → `Unknown`. |
| `source` | `string` | Provider identifier | No | `"openf1"` in V1. |

## Approximate Location (`GET /api/location`)

| Field | Type | Unit / Format | Nullable | Notes & Limitations |
|---|---|---|---|---|
| `timestamp` | `string` | UTC ISO 8601 (`...Z`) | No | Parsed from OpenF1 `date`. |
| `timestamp_ms` | `integer` | Epoch milliseconds (UTC) | No | Synchronised to the same playback clock. |
| `x`, `y`, `z` | `number \| null` | Arbitrary 3D Cartesian units | Yes | Arbitrary origin; **not** GPS lat/lon or an exact racing line. |
