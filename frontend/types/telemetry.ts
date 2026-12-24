export interface ApiErrorDetail {
  code: string;
  message: string;
  retryable: boolean;
}

export interface ApiErrorResponse {
  error: ApiErrorDetail;
}

export interface SourceMetadata {
  provider: string;
  is_historical: boolean;
  data_mode: string;
  retrieved_at: string;
  cache_hit: boolean;
  year: number | null;
  meeting_key: number | null;
  session_key: number | null;
  driver_number: number | null;
  record_count: number;
  note: string | null;
}

export interface SeasonsResponse {
  seasons: number[];
  metadata: SourceMetadata;
}

export interface MeetingSummary {
  meeting_key: number;
  meeting_name: string;
  meeting_official_name: string | null;
  location: string | null;
  country_name: string | null;
  country_code: string | null;
  circuit_short_name: string | null;
  year: number;
  date_start: string | null;
}

export interface MeetingsResponse {
  meetings: MeetingSummary[];
  metadata: SourceMetadata;
}

export interface SessionSummary {
  session_key: number;
  meeting_key: number;
  session_name: string;
  session_type: string | null;
  date_start: string | null;
  date_end: string | null;
  gmt_offset: string | null;
  country_name: string | null;
  circuit_short_name: string | null;
  year: number | null;
}

export interface SessionsResponse {
  sessions: SessionSummary[];
  metadata: SourceMetadata;
}

export interface DriverSummary {
  driver_number: number;
  broadcast_name: string | null;
  full_name: string | null;
  name_acronym: string | null;
  team_name: string | null;
  team_colour: string | null;
  country_code: string | null;
  session_key: number;
}

export interface DriversResponse {
  drivers: DriverSummary[];
  metadata: SourceMetadata;
}

export interface TelemetrySample {
  timestamp: string;
  timestamp_ms: number;
  driver_number: number;
  speed_kph: number | null;
  throttle_percent: number | null;
  brake_raw: number | null;
  rpm: number | null;
  gear: number | null;
  drs_raw: number | null;
  drs_label: string;
  source: string;
}

export interface TelemetryResponse {
  samples: TelemetrySample[];
  available: boolean;
  metadata: SourceMetadata;
}

export interface LocationSample {
  timestamp: string;
  timestamp_ms: number;
  driver_number: number;
  x: number | null;
  y: number | null;
  z: number | null;
  source: string;
}

export interface LocationResponse {
  samples: LocationSample[];
  available: boolean;
  coordinate_note: string;
  metadata: SourceMetadata;
}

export interface LapSummary {
  lap_number: number;
  driver_number: number;
  date_start: string | null;
  lap_duration: number | null;
  duration_sector_1: number | null;
  duration_sector_2: number | null;
  duration_sector_3: number | null;
  is_pit_out_lap: boolean | null;
  i1_speed: number | null;
  i2_speed: number | null;
  st_speed: number | null;
}

export interface LapsResponse {
  laps: LapSummary[];
  available: boolean;
  metadata: SourceMetadata;
}

export interface RaceControlEvent {
  timestamp: string | null;
  category: string | null;
  flag: string | null;
  scope: string | null;
  sector: number | null;
  driver_number: number | null;
  lap_number: number | null;
  message: string | null;
}

export interface RaceControlResponse {
  events: RaceControlEvent[];
  available: boolean;
  metadata: SourceMetadata;
}

export interface StintSummary {
  stint_number: number | null;
  driver_number: number;
  compound: string | null;
  lap_start: number | null;
  lap_end: number | null;
  tyre_age_at_start: number | null;
}

export interface PitStopSummary {
  timestamp: string | null;
  driver_number: number;
  lap_number: number | null;
  pit_duration: number | null;
}

export interface SessionOverviewResponse {
  stints: StintSummary[];
  pit_stops: PitStopSummary[];
  metadata: SourceMetadata;
}

export type LoadStatus = "idle" | "loading" | "success" | "empty" | "partial" | "error";
