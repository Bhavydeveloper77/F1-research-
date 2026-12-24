"use client";

import { RefreshCw } from "lucide-react";
import type {
  DriverSummary,
  MeetingSummary,
  SessionSummary,
} from "@/types/telemetry";

interface SessionControlBarProps {
  seasons: number[];
  selectedSeason: number | null;
  meetings: MeetingSummary[];
  selectedMeetingKey: number | null;
  sessions: SessionSummary[];
  selectedSessionKey: number | null;
  drivers: DriverSummary[];
  selectedDriverNumber: number | null;
  loadingSeasons: boolean;
  loadingMeetings: boolean;
  loadingSessions: boolean;
  loadingDrivers: boolean;
  loadingTelemetry: boolean;
  onSelectSeason: (year: number | null) => void;
  onSelectMeeting: (meetingKey: number | null) => void;
  onSelectSession: (sessionKey: number | null) => void;
  onSelectDriver: (driverNumber: number | null) => void;
  onReload: () => void;
}

export function SessionControlBar({
  seasons,
  selectedSeason,
  meetings,
  selectedMeetingKey,
  sessions,
  selectedSessionKey,
  drivers,
  selectedDriverNumber,
  loadingSeasons,
  loadingMeetings,
  loadingSessions,
  loadingDrivers,
  loadingTelemetry,
  onSelectSeason,
  onSelectMeeting,
  onSelectSession,
  onSelectDriver,
  onReload,
}: SessionControlBarProps) {
  return (
    <section
      aria-label="Session Selection"
      className="rounded-lg border border-[#252d3a] bg-[#12161d] p-3 sm:p-4"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
        <div className="lg:col-span-2">
          <label
            htmlFor="season-select"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#98a3b3]"
          >
            Season
          </label>
          <select
            id="season-select"
            value={selectedSeason ?? ""}
            disabled={loadingSeasons}
            onChange={(e) => {
              const val = e.target.value;
              onSelectSeason(val ? Number(val) : null);
            }}
            className="w-full rounded-md border border-[#252d3a] bg-[#191f28] px-3 py-2 text-sm text-[#f3f5f8] outline-none transition focus:border-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">
              {loadingSeasons ? "Loading seasons..." : "Select season"}
            </option>
            {seasons.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="meeting-select"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#98a3b3]"
          >
            Grand Prix / Meeting
          </label>
          <select
            id="meeting-select"
            value={selectedMeetingKey ?? ""}
            disabled={!selectedSeason || loadingMeetings}
            onChange={(e) => {
              const val = e.target.value;
              onSelectMeeting(val ? Number(val) : null);
            }}
            className="w-full rounded-md border border-[#252d3a] bg-[#191f28] px-3 py-2 text-sm text-[#f3f5f8] outline-none transition focus:border-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">
              {loadingMeetings
                ? "Loading meetings..."
                : !selectedSeason
                  ? "Select season first"
                  : meetings.length === 0
                    ? "No meetings found"
                    : "Select Grand Prix"}
            </option>
            {meetings.map((m) => (
              <option key={m.meeting_key} value={m.meeting_key}>
                {m.meeting_name}
                {m.location ? ` (${m.location})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="session-select"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#98a3b3]"
          >
            Session
          </label>
          <select
            id="session-select"
            value={selectedSessionKey ?? ""}
            disabled={!selectedMeetingKey || loadingSessions}
            onChange={(e) => {
              const val = e.target.value;
              onSelectSession(val ? Number(val) : null);
            }}
            className="w-full rounded-md border border-[#252d3a] bg-[#191f28] px-3 py-2 text-sm text-[#f3f5f8] outline-none transition focus:border-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">
              {loadingSessions
                ? "Loading sessions..."
                : !selectedMeetingKey
                  ? "Select meeting first"
                  : sessions.length === 0
                    ? "No sessions found"
                    : "Select session"}
            </option>
            {sessions.map((s) => (
              <option key={s.session_key} value={s.session_key}>
                {s.session_name}
                {s.session_type ? ` (${s.session_type})` : ""}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-3">
          <label
            htmlFor="driver-select"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#98a3b3]"
          >
            Driver
          </label>
          <select
            id="driver-select"
            value={selectedDriverNumber ?? ""}
            disabled={!selectedSessionKey || loadingDrivers}
            onChange={(e) => {
              const val = e.target.value;
              onSelectDriver(val ? Number(val) : null);
            }}
            className="w-full rounded-md border border-[#252d3a] bg-[#191f28] px-3 py-2 text-sm text-[#f3f5f8] outline-none transition focus:border-sky-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <option value="">
              {loadingDrivers
                ? "Loading drivers..."
                : !selectedSessionKey
                  ? "Select session first"
                  : drivers.length === 0
                    ? "No drivers found"
                    : "Select driver"}
            </option>
            {drivers.map((d) => {
              const labelName = d.name_acronym || d.full_name || d.broadcast_name || "Driver";
              const team = d.team_name ? ` — ${d.team_name}` : "";
              return (
                <option key={d.driver_number} value={d.driver_number}>
                  #{d.driver_number} {labelName}
                  {team}
                </option>
              );
            })}
          </select>
        </div>

        <div className="lg:col-span-1">
          <button
            type="button"
            onClick={onReload}
            disabled={!selectedSessionKey || !selectedDriverNumber || loadingTelemetry}
            title="Reload telemetry for selected driver"
            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#252d3a] bg-[#191f28] px-3 py-2 text-sm font-medium text-[#f3f5f8] transition hover:border-sky-400/60 hover:bg-[#222a36] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RefreshCw className={`h-4 w-4 ${loadingTelemetry ? "animate-spin text-sky-400" : ""}`} />
            <span className="lg:hidden">Reload</span>
          </button>
        </div>
      </div>
    </section>
  );
}
