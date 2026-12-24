import type {
  ApiErrorResponse,
  DriversResponse,
  LapsResponse,
  LocationResponse,
  MeetingsResponse,
  RaceControlResponse,
  SeasonsResponse,
  SessionOverviewResponse,
  SessionsResponse,
  TelemetryResponse,
} from "@/types/telemetry";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:8000";

export class ApiClientError extends Error {
  code: string;
  retryable: boolean;

  constructor(code: string, message: string, retryable = true) {
    super(message);
    this.name = "ApiClientError";
    this.code = code;
    this.retryable = retryable;
  }
}

async function fetchJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      signal,
      headers: { Accept: "application/json" },
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    throw new ApiClientError(
      "BACKEND_OFFLINE",
      "Could not reach the APEX LIVE backend API. Confirm the FastAPI server is running on port 8000.",
      true
    );
  }

  if (!response.ok) {
    try {
      const errBody = (await response.json()) as Partial<ApiErrorResponse>;
      if (errBody.error) {
        throw new ApiClientError(
          errBody.error.code,
          errBody.error.message,
          errBody.error.retryable
        );
      }
    } catch (parseErr) {
      if (parseErr instanceof ApiClientError) throw parseErr;
    }
    throw new ApiClientError(
      "HTTP_ERROR",
      `Request failed with status ${response.status}.`,
      response.status >= 500
    );
  }

  return (await response.json()) as T;
}

export const apiClient = {
  getSeasons: (signal?: AbortSignal) => fetchJson<SeasonsResponse>("/api/seasons", signal),
  getMeetings: (year: number, signal?: AbortSignal) =>
    fetchJson<MeetingsResponse>(`/api/meetings?year=${encodeURIComponent(year)}`, signal),
  getSessions: (meetingKey: number, signal?: AbortSignal) =>
    fetchJson<SessionsResponse>(`/api/sessions?meeting_key=${encodeURIComponent(meetingKey)}`, signal),
  getDrivers: (sessionKey: number, signal?: AbortSignal) =>
    fetchJson<DriversResponse>(`/api/drivers?session_key=${encodeURIComponent(sessionKey)}`, signal),
  getTelemetry: (sessionKey: number, driverNumber: number, signal?: AbortSignal) =>
    fetchJson<TelemetryResponse>(
      `/api/telemetry?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`,
      signal
    ),
  getLocation: (sessionKey: number, driverNumber: number, signal?: AbortSignal) =>
    fetchJson<LocationResponse>(
      `/api/location?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`,
      signal
    ),
  getLaps: (sessionKey: number, driverNumber: number, signal?: AbortSignal) =>
    fetchJson<LapsResponse>(
      `/api/laps?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`,
      signal
    ),
  getRaceControl: (sessionKey: number, signal?: AbortSignal) =>
    fetchJson<RaceControlResponse>(
      `/api/race-control?session_key=${encodeURIComponent(sessionKey)}`,
      signal
    ),
  getSessionOverview: (sessionKey: number, driverNumber: number, signal?: AbortSignal) =>
    fetchJson<SessionOverviewResponse>(
      `/api/session-overview?session_key=${encodeURIComponent(sessionKey)}&driver_number=${encodeURIComponent(driverNumber)}`,
      signal
    ),
};
