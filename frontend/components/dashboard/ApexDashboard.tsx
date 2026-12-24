"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Database,
  History,
  Info,
  Layers,
} from "lucide-react";
import { ContextPanels } from "@/components/dashboard/ContextPanels";
import { KpiRow } from "@/components/dashboard/KpiRow";
import { TelemetryChartsPanel } from "@/components/charts/TelemetryChartsPanel";
import { ReplayControlPanel } from "@/components/replay/ReplayControlPanel";
import { SessionControlBar } from "@/components/selectors/SessionControlBar";
import { TrackPositionPanel } from "@/components/track-map/TrackPositionPanel";
import { usePlaybackEngine } from "@/hooks/usePlaybackEngine";
import { ApiClientError, apiClient } from "@/lib/api-client";
import { formatUtcTimestamp } from "@/lib/formatters";
import type {
  DriverSummary,
  LapSummary,
  LoadStatus,
  LocationSample,
  MeetingSummary,
  PitStopSummary,
  RaceControlEvent,
  SessionSummary,
  SourceMetadata,
  StintSummary,
  TelemetrySample,
} from "@/types/telemetry";

type NavTab = "overview" | "telemetry" | "laps" | "about";

export function ApexDashboard() {
  const [activeTab, setActiveTab] = useState<NavTab>("overview");

  // Selector options & selections
  const [seasons, setSeasons] = useState<number[]>([]);
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [meetings, setMeetings] = useState<MeetingSummary[]>([]);
  const [selectedMeetingKey, setSelectedMeetingKey] = useState<number | null>(null);
  const [sessions, setSessions] = useState<SessionSummary[]>([]);
  const [selectedSessionKey, setSelectedSessionKey] = useState<number | null>(null);
  const [drivers, setDrivers] = useState<DriverSummary[]>([]);
  const [selectedDriverNumber, setSelectedDriverNumber] = useState<number | null>(null);

  // Loading states for selectors
  const [loadingSeasons, setLoadingSeasons] = useState(false);
  const [loadingMeetings, setLoadingMeetings] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [loadingDrivers, setLoadingDrivers] = useState(false);

  // Telemetry & optional data
  const [telemetryStatus, setTelemetryStatus] = useState<LoadStatus>("idle");
  const [telemetrySamples, setTelemetrySamples] = useState<TelemetrySample[]>([]);
  const [telemetryMeta, setTelemetryMeta] = useState<SourceMetadata | null>(null);
  const [errorState, setErrorState] = useState<{
    code: string;
    message: string;
    retryable: boolean;
  } | null>(null);

  const [locationSamples, setLocationSamples] = useState<LocationSample[]>([]);
  const [locationAvailable, setLocationAvailable] = useState(false);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [coordinateNote, setCoordinateNote] = useState<string | undefined>(undefined);

  const [laps, setLaps] = useState<LapSummary[]>([]);
  const [lapsAvailable, setLapsAvailable] = useState(false);
  const [raceControl, setRaceControl] = useState<RaceControlEvent[]>([]);
  const [raceControlAvailable, setRaceControlAvailable] = useState(false);
  const [stints, setStints] = useState<StintSummary[]>([]);
  const [pitStops, setPitStops] = useState<PitStopSummary[]>([]);

  const dataAbortRef = useRef<AbortController | null>(null);
  const selectorAbortRef = useRef<AbortController | null>(null);
  const shouldAutoPlayRef = useRef<boolean>(false);

  const playback = usePlaybackEngine(telemetrySamples, locationSamples, laps);

  // Auto-play and jump to first on-track action on initial auto-load so the dashboard
  // immediately animates real historical race telemetry instead of starting blank.
  useEffect(() => {
    if (!shouldAutoPlayRef.current) return;
    if (telemetryStatus !== "success" || telemetrySamples.length === 0) return;
    shouldAutoPlayRef.current = false;

    const firstMoving = telemetrySamples.find(
      (s) => s.speed_kph !== null && s.speed_kph > 80
    );
    if (firstMoving) {
      const offsetMs = Math.max(0, firstMoving.timestamp_ms - telemetrySamples[0].timestamp_ms);
      playback.seekToElapsedMs(offsetMs);
    }
    playback.play();
  }, [telemetryStatus, telemetrySamples, playback]);

  const clearLoadedTelemetry = useCallback(() => {
    dataAbortRef.current?.abort();
    setTelemetrySamples([]);
    setTelemetryMeta(null);
    setTelemetryStatus("idle");
    setErrorState(null);
    setLocationSamples([]);
    setLocationAvailable(false);
    setLoadingLocation(false);
    setLaps([]);
    setLapsAvailable(false);
    setRaceControl([]);
    setRaceControlAvailable(false);
    setStints([]);
    setPitStops([]);
  }, []);

  // Load seasons on mount and auto-load the latest completed race for immediate replay
  useEffect(() => {
    const controller = new AbortController();
    setLoadingSeasons(true);

    async function bootstrapLatestRace() {
      try {
        const seasonsRes = await apiClient.getSeasons(controller.signal);
        setSeasons(seasonsRes.seasons);
        setErrorState(null);
        setLoadingSeasons(false);

        if (seasonsRes.seasons.length === 0) return;

        const nowMs = Date.now();
        for (const year of seasonsRes.seasons) {
          setSelectedSeason(year);
          setLoadingMeetings(true);
          const meetingsRes = await apiClient.getMeetings(year, controller.signal);
          setMeetings(meetingsRes.meetings);
          setLoadingMeetings(false);

          const completedMeetings = meetingsRes.meetings.filter((m) => {
            if (!m.date_start) return true;
            const t = Date.parse(m.date_start);
            return Number.isNaN(t) || t <= nowMs;
          });
          const gpMeetings = completedMeetings.filter(
            (m) => !m.meeting_name.toLowerCase().includes("testing")
          );
          const targetMeeting =
            gpMeetings[gpMeetings.length - 1] ??
            completedMeetings[completedMeetings.length - 1];

          if (!targetMeeting) continue;

          setSelectedMeetingKey(targetMeeting.meeting_key);
          setLoadingSessions(true);
          const sessionsRes = await apiClient.getSessions(
            targetMeeting.meeting_key,
            controller.signal
          );
          setSessions(sessionsRes.sessions);
          setLoadingSessions(false);

          const completedSessions = sessionsRes.sessions.filter((s) => {
            if (!s.date_start) return true;
            const t = Date.parse(s.date_start);
            return Number.isNaN(t) || t <= nowMs;
          });
          const targetSession =
            completedSessions.find((s) => s.session_name.toLowerCase() === "race") ??
            completedSessions[completedSessions.length - 1] ??
            sessionsRes.sessions[sessionsRes.sessions.length - 1];

          if (!targetSession) continue;

          setSelectedSessionKey(targetSession.session_key);
          setLoadingDrivers(true);
          const driversRes = await apiClient.getDrivers(
            targetSession.session_key,
            controller.signal
          );
          setDrivers(driversRes.drivers);
          setLoadingDrivers(false);

          const targetDriver = driversRes.drivers[0];
          if (!targetDriver) continue;

          setSelectedDriverNumber(targetDriver.driver_number);
          shouldAutoPlayRef.current = true;
          // Trigger dataset load directly
          setTelemetryStatus("loading");
          setLoadingLocation(true);

          const [telRes] = await Promise.all([
            apiClient.getTelemetry(
              targetSession.session_key,
              targetDriver.driver_number,
              controller.signal
            ),
            apiClient
              .getLocation(
                targetSession.session_key,
                targetDriver.driver_number,
                controller.signal
              )
              .then((locRes) => {
                setLocationSamples(locRes.samples);
                setLocationAvailable(locRes.available);
                setCoordinateNote(locRes.coordinate_note);
              })
              .catch(() => {
                setLocationSamples([]);
                setLocationAvailable(false);
              })
              .finally(() => setLoadingLocation(false)),
            apiClient
              .getLaps(
                targetSession.session_key,
                targetDriver.driver_number,
                controller.signal
              )
              .then((lapsRes) => {
                setLaps(lapsRes.laps);
                setLapsAvailable(lapsRes.available);
              })
              .catch(() => {
                setLaps([]);
                setLapsAvailable(false);
              }),
            apiClient
              .getRaceControl(targetSession.session_key, controller.signal)
              .then((rcRes) => {
                setRaceControl(rcRes.events);
                setRaceControlAvailable(rcRes.available);
              })
              .catch(() => {
                setRaceControl([]);
                setRaceControlAvailable(false);
              }),
            apiClient
              .getSessionOverview(
                targetSession.session_key,
                targetDriver.driver_number,
                controller.signal
              )
              .then((ovRes) => {
                setStints(ovRes.stints);
                setPitStops(ovRes.pit_stops);
              })
              .catch(() => {
                setStints([]);
                setPitStops([]);
              }),
          ]);

          if (!telRes.available || telRes.samples.length === 0) {
            continue;
          }
          setTelemetrySamples(telRes.samples);
          setTelemetryMeta(telRes.metadata);
          setTelemetryStatus("success");
          return;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        const apiErr =
          err instanceof ApiClientError
            ? err
            : new ApiClientError("LOAD_FAILED", "Failed to load latest race telemetry.");
        setErrorState({
          code: apiErr.code,
          message: apiErr.message,
          retryable: apiErr.retryable,
        });
      } finally {
        setLoadingSeasons(false);
        setLoadingMeetings(false);
        setLoadingSessions(false);
        setLoadingDrivers(false);
      }
    }

    bootstrapLatestRace();
    return () => controller.abort();
  }, []);

  const handleSelectSeason = useCallback(
    (year: number | null) => {
      selectorAbortRef.current?.abort();
      clearLoadedTelemetry();
      setSelectedSeason(year);
      setMeetings([]);
      setSelectedMeetingKey(null);
      setSessions([]);
      setSelectedSessionKey(null);
      setDrivers([]);
      setSelectedDriverNumber(null);

      if (!year) return;
      const controller = new AbortController();
      selectorAbortRef.current = controller;
      setLoadingMeetings(true);
      apiClient
        .getMeetings(year, controller.signal)
        .then((res) => {
          setMeetings(res.meetings);
          setErrorState(null);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          const apiErr =
            err instanceof ApiClientError
              ? err
              : new ApiClientError("LOAD_FAILED", "Failed to load meetings.");
          setErrorState({
            code: apiErr.code,
            message: apiErr.message,
            retryable: apiErr.retryable,
          });
        })
        .finally(() => setLoadingMeetings(false));
    },
    [clearLoadedTelemetry]
  );

  const handleSelectMeeting = useCallback(
    (meetingKey: number | null) => {
      selectorAbortRef.current?.abort();
      clearLoadedTelemetry();
      setSelectedMeetingKey(meetingKey);
      setSessions([]);
      setSelectedSessionKey(null);
      setDrivers([]);
      setSelectedDriverNumber(null);

      if (!meetingKey) return;
      const controller = new AbortController();
      selectorAbortRef.current = controller;
      setLoadingSessions(true);
      apiClient
        .getSessions(meetingKey, controller.signal)
        .then((res) => {
          setSessions(res.sessions);
          setErrorState(null);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          const apiErr =
            err instanceof ApiClientError
              ? err
              : new ApiClientError("LOAD_FAILED", "Failed to load sessions.");
          setErrorState({
            code: apiErr.code,
            message: apiErr.message,
            retryable: apiErr.retryable,
          });
        })
        .finally(() => setLoadingSessions(false));
    },
    [clearLoadedTelemetry]
  );

  const handleSelectSession = useCallback(
    (sessionKey: number | null) => {
      selectorAbortRef.current?.abort();
      clearLoadedTelemetry();
      setSelectedSessionKey(sessionKey);
      setDrivers([]);
      setSelectedDriverNumber(null);

      if (!sessionKey) return;
      const controller = new AbortController();
      selectorAbortRef.current = controller;
      setLoadingDrivers(true);
      apiClient
        .getDrivers(sessionKey, controller.signal)
        .then((res) => {
          setDrivers(res.drivers);
          setErrorState(null);
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          const apiErr =
            err instanceof ApiClientError
              ? err
              : new ApiClientError("LOAD_FAILED", "Failed to load drivers.");
          setErrorState({
            code: apiErr.code,
            message: apiErr.message,
            retryable: apiErr.retryable,
          });
        })
        .finally(() => setLoadingDrivers(false));
    },
    [clearLoadedTelemetry]
  );

  const loadDriverDataset = useCallback(
    (sessionKey: number, driverNumber: number) => {
      clearLoadedTelemetry();
      const controller = new AbortController();
      dataAbortRef.current = controller;
      setTelemetryStatus("loading");
      setLoadingLocation(true);

      apiClient
        .getTelemetry(sessionKey, driverNumber, controller.signal)
        .then((telRes) => {
          setTelemetrySamples(telRes.samples);
          setTelemetryMeta(telRes.metadata);
          setErrorState(null);
          if (!telRes.available || telRes.samples.length === 0) {
            setTelemetryStatus("empty");
          } else {
            setTelemetryStatus("success");
          }
        })
        .catch((err) => {
          if (err instanceof DOMException && err.name === "AbortError") return;
          const apiErr =
            err instanceof ApiClientError
              ? err
              : new ApiClientError("LOAD_FAILED", "Failed to load car telemetry.");
          setTelemetryStatus("error");
          setErrorState({
            code: apiErr.code,
            message: apiErr.message,
            retryable: apiErr.retryable,
          });
        });

      // Optional endpoints — never fail the main dashboard if unavailable
      apiClient
        .getLocation(sessionKey, driverNumber, controller.signal)
        .then((locRes) => {
          setLocationSamples(locRes.samples);
          setLocationAvailable(locRes.available);
          setCoordinateNote(locRes.coordinate_note);
        })
        .catch(() => {
          setLocationSamples([]);
          setLocationAvailable(false);
        })
        .finally(() => setLoadingLocation(false));

      apiClient
        .getLaps(sessionKey, driverNumber, controller.signal)
        .then((lapsRes) => {
          setLaps(lapsRes.laps);
          setLapsAvailable(lapsRes.available);
        })
        .catch(() => {
          setLaps([]);
          setLapsAvailable(false);
        });

      apiClient
        .getRaceControl(sessionKey, controller.signal)
        .then((rcRes) => {
          setRaceControl(rcRes.events);
          setRaceControlAvailable(rcRes.available);
        })
        .catch(() => {
          setRaceControl([]);
          setRaceControlAvailable(false);
        });

      apiClient
        .getSessionOverview(sessionKey, driverNumber, controller.signal)
        .then((ovRes) => {
          setStints(ovRes.stints);
          setPitStops(ovRes.pit_stops);
        })
        .catch(() => {
          setStints([]);
          setPitStops([]);
        });
    },
    [clearLoadedTelemetry]
  );

  const handleSelectDriver = useCallback(
    (driverNumber: number | null) => {
      setSelectedDriverNumber(driverNumber);
      if (!driverNumber || !selectedSessionKey) {
        clearLoadedTelemetry();
        return;
      }
      loadDriverDataset(selectedSessionKey, driverNumber);
    },
    [selectedSessionKey, clearLoadedTelemetry, loadDriverDataset]
  );

  const handleReload = useCallback(() => {
    if (selectedSessionKey && selectedDriverNumber) {
      loadDriverDataset(selectedSessionKey, selectedDriverNumber);
    }
  }, [selectedSessionKey, selectedDriverNumber, loadDriverDataset]);

  const selectedMeeting = meetings.find((m) => m.meeting_key === selectedMeetingKey) ?? null;
  const selectedSession = sessions.find((s) => s.session_key === selectedSessionKey) ?? null;
  const selectedDriver = drivers.find((d) => d.driver_number === selectedDriverNumber) ?? null;

  const hasTelemetry = telemetryStatus === "success" && telemetrySamples.length > 0;

  return (
    <div className="min-h-screen bg-[#0b0d11] text-[#f3f5f8]">
      {/* Top App Shell Header */}
      <header className="border-b border-[#252d3a] bg-[#12161d]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2.5 w-2.5 rounded-sm bg-sky-400" />
              <span className="font-mono text-base font-bold tracking-widest text-[#f3f5f8]">
                APEX LIVE
              </span>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              <History className="h-3 w-3" />
              HISTORICAL REPLAY
            </span>
          </div>

          <nav aria-label="Primary Navigation" className="flex items-center gap-1">
            {(
              [
                { id: "overview", label: "Overview", icon: Activity },
                { id: "telemetry", label: "Telemetry", icon: Layers },
                { id: "laps", label: "Lap Analysis", icon: Database },
                { id: "about", label: "Data Sources / About", icon: Info },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
                  activeTab === id
                    ? "bg-[#191f28] text-sky-300 ring-1 ring-[#252d3a]"
                    : "text-[#98a3b3] hover:text-[#f3f5f8]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
                <span className="sm:hidden">{label.split(" ")[0]}</span>
              </button>
            ))}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-4 px-4 py-4 sm:px-6 sm:py-5">
        {activeTab === "about" ? (
          <section className="rounded-lg border border-[#252d3a] bg-[#12161d] p-6 space-y-4 max-w-3xl">
            <h1 className="text-lg font-semibold text-[#f3f5f8]">
              About APEX LIVE &amp; Data Sources
            </h1>
            <p className="text-sm leading-relaxed text-[#98a3b3]">
              APEX LIVE is an independent educational motorsport analytics project. It is not
              affiliated with or endorsed by Formula 1, FIA, OpenF1 or any racing team.
              Historical telemetry is provided by OpenF1 and is displayed for educational and
              analytical purposes. Data availability and accuracy depend on the upstream source.
            </p>
            <div className="rounded-md border border-[#252d3a] bg-[#0b0d11] p-4 text-xs text-[#98a3b3] space-y-2">
              <div>
                <strong className="text-[#f3f5f8]">Data Mode:</strong> Timestamp-based
                Historical Replay (OpenF1 free historical data from 2023 onward, ~3.7 Hz car
                telemetry). Real-time live feeds are not included in V1.
              </div>
              <div>
                <strong className="text-[#f3f5f8]">Coordinate Limitation:</strong> OpenF1
                location samples are approximate 3D Cartesian coordinates with an arbitrary
                origin, not GPS latitude/longitude or a surveyed racing line.
              </div>
              <div>
                <strong className="text-[#f3f5f8]">Brake &amp; DRS Fields:</strong> Brake is
                a raw pressed/not-pressed indicator (commonly 100 or 0), not calibrated brake
                pressure. DRS preserves raw encoded states; undocumented states remain labelled{" "}
                <code className="text-[#f3f5f8]">Unknown</code>.
              </div>
              <div>
                <strong className="text-[#f3f5f8]">Documentation:</strong>{" "}
                <a
                  href="https://openf1.org/docs/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 underline hover:text-sky-300"
                >
                  https://openf1.org/docs/
                </a>
              </div>
            </div>
          </section>
        ) : (
          <>
            <SessionControlBar
              seasons={seasons}
              selectedSeason={selectedSeason}
              meetings={meetings}
              selectedMeetingKey={selectedMeetingKey}
              sessions={sessions}
              selectedSessionKey={selectedSessionKey}
              drivers={drivers}
              selectedDriverNumber={selectedDriverNumber}
              loadingSeasons={loadingSeasons}
              loadingMeetings={loadingMeetings}
              loadingSessions={loadingSessions}
              loadingDrivers={loadingDrivers}
              loadingTelemetry={telemetryStatus === "loading"}
              onSelectSeason={handleSelectSeason}
              onSelectMeeting={handleSelectMeeting}
              onSelectSession={handleSelectSession}
              onSelectDriver={handleSelectDriver}
              onReload={handleReload}
            />

            {/* Source Metadata & Status Banner */}
            {(selectedDriver || telemetryMeta) && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#252d3a] bg-[#12161d] px-3.5 py-2 text-xs text-[#98a3b3]">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-[#f3f5f8]">
                    {selectedMeeting?.meeting_name ?? "—"} · {selectedSession?.session_name ?? "—"}
                  </span>
                  {selectedDriver && (
                    <span>
                      #{selectedDriver.driver_number}{" "}
                      {selectedDriver.full_name || selectedDriver.name_acronym}
                      {selectedDriver.team_name ? ` (${selectedDriver.team_name})` : ""}
                    </span>
                  )}
                </div>
                {telemetryMeta && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-[#687487]">
                    <span>Source: {telemetryMeta.provider} (historical)</span>
                    <span>Samples: {telemetryMeta.record_count.toLocaleString()}</span>
                    <span>Cache: {telemetryMeta.cache_hit ? "hit" : "miss"}</span>
                    <span>Retrieved: {formatUtcTimestamp(telemetryMeta.retrieved_at)}</span>
                  </div>
                )}
              </div>
            )}

            {/* Error State */}
            {errorState && (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200"
              >
                <div className="flex items-center gap-2.5">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  <div>
                    <span className="font-mono text-xs uppercase text-rose-300">
                      [{errorState.code}]{" "}
                    </span>
                    <span>{errorState.message}</span>
                  </div>
                </div>
                {errorState.retryable && selectedSessionKey && selectedDriverNumber && (
                  <button
                    type="button"
                    onClick={handleReload}
                    className="rounded border border-rose-400/50 bg-rose-500/20 px-3 py-1 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
                  >
                    Retry
                  </button>
                )}
              </div>
            )}

            {/* KPI Row */}
            <KpiRow
              sample={playback.currentSample}
              currentLapNumber={playback.currentLapNumber}
              hasTelemetry={hasTelemetry}
            />

            {/* Replay Controls */}
            <ReplayControlPanel
              status={playback.status}
              speed={playback.speed}
              elapsedMs={playback.elapsedMs}
              durationMs={playback.durationMs}
              progressRatio={playback.progressRatio}
              currentTimestampIso={playback.currentSample?.timestamp ?? null}
              disabled={!hasTelemetry}
              onPlay={playback.play}
              onPause={playback.pause}
              onRestart={playback.restart}
              onSeekRatio={playback.seekToRatio}
              onSpeedChange={playback.setSpeed}
            />

            {/* Main Content */}
            {telemetryStatus === "idle" && (
              <div className="rounded-lg border border-dashed border-[#252d3a] bg-[#12161d]/60 p-8 text-center">
                <p className="text-sm font-medium text-[#f3f5f8]">
                  Select a Season, Grand Prix, Session, and Driver to load historical telemetry.
                </p>
                <p className="mt-1 text-xs text-[#687487]">
                  Real recorded samples will be fetched once from OpenF1 via the FastAPI backend
                  and replayed locally according to their UTC timestamps.
                </p>
              </div>
            )}

            {telemetryStatus === "loading" && (
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-52 animate-pulse rounded-lg border border-[#252d3a] bg-[#12161d]"
                  />
                ))}
              </div>
            )}

            {telemetryStatus === "empty" && (
              <div className="rounded-lg border border-dashed border-[#252d3a] bg-[#12161d] p-8 text-center">
                <p className="text-sm font-medium text-[#f3f5f8]">
                  No car telemetry records found for this driver and session.
                </p>
                <p className="mt-1 text-xs text-[#687487]">
                  OpenF1 returned an empty dataset. Try another driver or session.
                </p>
              </div>
            )}

            {hasTelemetry && (
              <>
                {activeTab === "overview" && (
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
                    <div className="xl:col-span-8">
                      <TelemetryChartsPanel
                        samples={telemetrySamples}
                        startMs={playback.startMs}
                        currentTimeMs={playback.currentTimeMs}
                      />
                    </div>
                    <div className="space-y-4 xl:col-span-4">
                      <TrackPositionPanel
                        locations={locationSamples}
                        available={locationAvailable}
                        loading={loadingLocation}
                        currentLocation={playback.currentLocation}
                        coordinateNote={coordinateNote}
                      />
                    </div>
                    <div className="xl:col-span-12">
                      <ContextPanels
                        laps={laps}
                        lapsAvailable={lapsAvailable}
                        raceControl={raceControl}
                        raceControlAvailable={raceControlAvailable}
                        stints={stints}
                        pitStops={pitStops}
                      />
                    </div>
                  </div>
                )}

                {activeTab === "telemetry" && (
                  <TelemetryChartsPanel
                    samples={telemetrySamples}
                    startMs={playback.startMs}
                    currentTimeMs={playback.currentTimeMs}
                  />
                )}

                {activeTab === "laps" && (
                  <ContextPanels
                    laps={laps}
                    lapsAvailable={lapsAvailable}
                    raceControl={raceControl}
                    raceControlAvailable={raceControlAvailable}
                    stints={stints}
                    pitStops={pitStops}
                  />
                )}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
