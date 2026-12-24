import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KpiRow } from "@/components/dashboard/KpiRow";
import { TrackPositionPanel } from "@/components/track-map/TrackPositionPanel";
import type { TelemetrySample } from "@/types/telemetry";

describe("Dashboard components honest rendering", () => {
  it("renders em-dashes instead of fabricated zeros before telemetry loads", () => {
    render(<KpiRow sample={null} currentLapNumber={null} hasTelemetry={false} />);
    const dashes = screen.getAllByText("—");
    expect(dashes.length).toBe(7);
  });

  it("preserves null fields as em-dashes or Unavailable when sample has missing values", () => {
    const partialSample: TelemetrySample = {
      timestamp: "2024-03-02T15:00:00Z",
      timestamp_ms: 1000,
      driver_number: 1,
      speed_kph: 300,
      throttle_percent: null,
      brake_raw: null,
      rpm: null,
      gear: null,
      drs_raw: null,
      drs_label: "Unknown",
      source: "fixture",
    };

    render(<KpiRow sample={partialSample} currentLapNumber={null} hasTelemetry={true} />);
    expect(screen.getByText("300")).toBeInTheDocument();
    expect(screen.getAllByText("Unavailable").length).toBe(2);
    expect(screen.getAllByText("—").length).toBe(4);
  });

  it("renders an honest empty state when location data is unavailable", () => {
    render(
      <TrackPositionPanel
        locations={[]}
        available={false}
        loading={false}
        currentLocation={null}
      />
    );
    expect(screen.getByText("Unavailable for this session")).toBeInTheDocument();
  });
});
