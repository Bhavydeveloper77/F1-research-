"use client";

import { formatLapDuration, formatUtcTimestamp } from "@/lib/formatters";
import type {
  LapSummary,
  PitStopSummary,
  RaceControlEvent,
  StintSummary,
} from "@/types/telemetry";

interface ContextPanelsProps {
  laps: readonly LapSummary[];
  lapsAvailable: boolean;
  raceControl: readonly RaceControlEvent[];
  raceControlAvailable: boolean;
  stints: readonly StintSummary[];
  pitStops: readonly PitStopSummary[];
}

export function ContextPanels({
  laps,
  lapsAvailable,
  raceControl,
  raceControlAvailable,
  stints,
  pitStops,
}: ContextPanelsProps) {
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {/* Laps table */}
      <section className="rounded-lg border border-[#252d3a] bg-[#12161d] p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#f3f5f8]">
          Lap &amp; Sector Timing
        </h2>
        {!lapsAvailable || laps.length === 0 ? (
          <p className="mt-3 text-xs text-[#687487]">
            Unavailable for this session.
          </p>
        ) : (
          <div className="mt-3 max-h-64 overflow-auto rounded border border-[#252d3a]">
            <table className="w-full text-left font-mono text-xs tabular-nums">
              <thead className="sticky top-0 bg-[#191f28] text-[11px] uppercase text-[#98a3b3]">
                <tr>
                  <th className="px-3 py-2">Lap</th>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">S1</th>
                  <th className="px-3 py-2">S2</th>
                  <th className="px-3 py-2">S3</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#191f28]">
                {laps.map((lap) => (
                  <tr key={lap.lap_number} className="hover:bg-[#191f28]/60">
                    <td className="px-3 py-1.5 font-semibold text-[#f3f5f8]">
                      {lap.lap_number}
                      {lap.is_pit_out_lap ? " (OUT)" : ""}
                    </td>
                    <td className="px-3 py-1.5 text-sky-300">
                      {formatLapDuration(lap.lap_duration)}
                    </td>
                    <td className="px-3 py-1.5 text-[#98a3b3]">
                      {formatLapDuration(lap.duration_sector_1)}
                    </td>
                    <td className="px-3 py-1.5 text-[#98a3b3]">
                      {formatLapDuration(lap.duration_sector_2)}
                    </td>
                    <td className="px-3 py-1.5 text-[#98a3b3]">
                      {formatLapDuration(lap.duration_sector_3)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Race Control & Stints */}
      <section className="space-y-4 rounded-lg border border-[#252d3a] bg-[#12161d] p-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#f3f5f8]">
            Tyre Stints &amp; Pit Stops
          </h2>
          {stints.length === 0 && pitStops.length === 0 ? (
            <p className="mt-2 text-xs text-[#687487]">
              Unavailable for this session.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {stints.map((stint, i) => (
                <div
                  key={`${stint.stint_number ?? i}`}
                  className="rounded border border-[#252d3a] bg-[#191f28] px-2.5 py-1.5 text-xs"
                >
                  <span className="font-semibold text-[#f3f5f8]">
                    {stint.compound || "Unknown"}
                  </span>
                  <span className="ml-2 font-mono text-[#98a3b3]">
                    Laps {stint.lap_start ?? "?"}–{stint.lap_end ?? "?"}
                  </span>
                </div>
              ))}
              {pitStops.map((pit, i) => (
                <div
                  key={i}
                  className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 font-mono text-xs text-amber-300"
                >
                  Pit Lap {pit.lap_number ?? "?"} ({pit.pit_duration?.toFixed(1) ?? "—"}s)
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#f3f5f8]">
            Race Control Timeline
          </h2>
          {!raceControlAvailable || raceControl.length === 0 ? (
            <p className="mt-2 text-xs text-[#687487]">
              Unavailable for this session.
            </p>
          ) : (
            <ul className="mt-2 max-h-44 space-y-1.5 overflow-auto pr-1 text-xs">
              {raceControl.map((ev, idx) => (
                <li
                  key={idx}
                  className="rounded border border-[#252d3a] bg-[#0b0d11]/60 px-2.5 py-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#687487]">
                    <span className="font-mono">{formatUtcTimestamp(ev.timestamp)}</span>
                    {ev.flag && (
                      <span className="rounded bg-[#191f28] px-1.5 py-0.5 font-semibold text-amber-300">
                        {ev.flag}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[#f3f5f8]">{ev.message || "—"}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
