"use client";

import {
  formatBrakeState,
  formatNullableNumber,
} from "@/lib/formatters";
import type { TelemetrySample } from "@/types/telemetry";

interface KpiRowProps {
  sample: TelemetrySample | null;
  currentLapNumber: number | null;
  hasTelemetry: boolean;
}

export function KpiRow({ sample, currentLapNumber, hasTelemetry }: KpiRowProps) {
  const speedText = hasTelemetry && sample ? formatNullableNumber(sample.speed_kph) : "—";
  const rpmText = hasTelemetry && sample ? formatNullableNumber(sample.rpm) : "—";
  const throttleText =
    hasTelemetry && sample ? formatNullableNumber(sample.throttle_percent, "%") : "—";
  const brakeText = hasTelemetry && sample ? formatBrakeState(sample.brake_raw) : "—";
  const gearText =
    hasTelemetry && sample && sample.gear !== null
      ? sample.gear === 0
        ? "N"
        : String(sample.gear)
      : "—";
  const drsText =
    hasTelemetry && sample
      ? sample.drs_raw !== null
        ? `${sample.drs_label} (${sample.drs_raw})`
        : "Unavailable"
      : "—";
  const lapText =
    hasTelemetry && currentLapNumber !== null ? `Lap ${currentLapNumber}` : "—";

  const isBraking = hasTelemetry && sample?.brake_raw !== null && (sample?.brake_raw ?? 0) > 0;
  const isDrsActive =
    hasTelemetry &&
    sample?.drs_raw !== null &&
    sample?.drs_raw !== undefined &&
    [10, 12, 14].includes(sample.drs_raw);

  const cards = [
    {
      label: "Speed",
      value: speedText,
      unit: hasTelemetry && sample?.speed_kph !== null ? "km/h" : undefined,
      accent: "text-sky-400",
    },
    {
      label: "Engine RPM",
      value: rpmText,
      unit: hasTelemetry && sample?.rpm !== null ? "rpm" : undefined,
      accent: "text-amber-400",
    },
    {
      label: "Throttle",
      value: throttleText,
      accent: "text-emerald-400",
    },
    {
      label: "Brake State",
      value: brakeText,
      accent: isBraking ? "text-rose-400" : "text-[#f3f5f8]",
    },
    {
      label: "Gear",
      value: gearText,
      accent: "text-[#f3f5f8]",
    },
    {
      label: "DRS State",
      value: drsText,
      accent: isDrsActive ? "text-emerald-400" : "text-[#f3f5f8]",
    },
    {
      label: "Lap",
      value: lapText,
      accent: "text-[#f3f5f8]",
    },
  ];

  return (
    <section
      aria-label="Current Telemetry Readouts"
      className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-7"
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-lg border border-[#252d3a] bg-[#12161d] px-3.5 py-2.5"
        >
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#98a3b3]">
            {card.label}
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span
              className={`font-mono text-lg font-semibold tabular-nums tracking-tight ${card.accent}`}
            >
              {card.value}
            </span>
            {card.unit && (
              <span className="text-xs text-[#687487]">{card.unit}</span>
            )}
          </div>
        </div>
      ))}
    </section>
  );
}
