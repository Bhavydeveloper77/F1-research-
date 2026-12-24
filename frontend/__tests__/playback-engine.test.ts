import { describe, expect, it } from "vitest";
import {
  advancePlaybackTime,
  clampPlaybackTime,
  findLapNumberAtTime,
  findSampleIndexAtTime,
  getPlaybackBounds,
} from "@/lib/playback-engine";
import type { LapSummary, TelemetrySample } from "@/types/telemetry";

// Explicitly labelled test fixture (not real telemetry)
const FIXTURE_SAMPLES: TelemetrySample[] = [
  {
    timestamp: "2024-03-02T15:00:00.000Z",
    timestamp_ms: 1_000_000,
    driver_number: 1,
    speed_kph: 100,
    throttle_percent: 50,
    brake_raw: 0,
    rpm: 8000,
    gear: 3,
    drs_raw: 0,
    drs_label: "Off / Closed",
    source: "fixture",
  },
  {
    timestamp: "2024-03-02T15:00:00.350Z",
    timestamp_ms: 1_000_350,
    driver_number: 1,
    speed_kph: 140,
    throttle_percent: 80,
    brake_raw: 0,
    rpm: 9500,
    gear: 4,
    drs_raw: 8,
    drs_label: "Eligible / Detected",
    source: "fixture",
  },
  {
    timestamp: "2024-03-02T15:00:01.200Z",
    timestamp_ms: 1_001_200,
    driver_number: 1,
    speed_kph: 220,
    throttle_percent: 100,
    brake_raw: 0,
    rpm: 11200,
    gear: 6,
    drs_raw: 12,
    drs_label: "Active / On",
    source: "fixture",
  },
];

describe("playback-engine", () => {
  it("computes bounds from first and last timestamp", () => {
    const bounds = getPlaybackBounds(FIXTURE_SAMPLES);
    expect(bounds).toEqual({
      startMs: 1_000_000,
      endMs: 1_001_200,
      durationMs: 1_200,
    });
    expect(getPlaybackBounds([])).toEqual({ startMs: 0, endMs: 0, durationMs: 0 });
  });

  it("binary searches irregular timestamps accurately", () => {
    expect(findSampleIndexAtTime([], 1_000_000)).toBe(-1);
    expect(findSampleIndexAtTime(FIXTURE_SAMPLES, 999_000)).toBe(0);
    expect(findSampleIndexAtTime(FIXTURE_SAMPLES, 1_000_000)).toBe(0);
    expect(findSampleIndexAtTime(FIXTURE_SAMPLES, 1_000_349)).toBe(0);
    expect(findSampleIndexAtTime(FIXTURE_SAMPLES, 1_000_350)).toBe(1);
    expect(findSampleIndexAtTime(FIXTURE_SAMPLES, 1_001_199)).toBe(1);
    expect(findSampleIndexAtTime(FIXTURE_SAMPLES, 1_001_200)).toBe(2);
    expect(findSampleIndexAtTime(FIXTURE_SAMPLES, 1_005_000)).toBe(2);
  });

  it("advances playback deterministically and flags completion at endMs", () => {
    const step1 = advancePlaybackTime(1_000_000, 100, 2, 1_001_200);
    expect(step1).toEqual({ nextTimeMs: 1_000_200, completed: false });

    const stepEnd = advancePlaybackTime(1_001_000, 200, 2, 1_001_200);
    expect(stepEnd).toEqual({ nextTimeMs: 1_001_200, completed: true });
  });

  it("clamps playback time within bounds", () => {
    expect(clampPlaybackTime(500, 1000, 2000)).toBe(1000);
    expect(clampPlaybackTime(2500, 1000, 2000)).toBe(2000);
    expect(clampPlaybackTime(1500, 1000, 2000)).toBe(1500);
  });

  it("derives current lap number from lap start timestamps", () => {
    const laps: LapSummary[] = [
      {
        lap_number: 1,
        driver_number: 1,
        date_start: "2024-03-02T15:00:00.000Z",
        lap_duration: 90,
        duration_sector_1: null,
        duration_sector_2: null,
        duration_sector_3: null,
        is_pit_out_lap: false,
        i1_speed: null,
        i2_speed: null,
        st_speed: null,
      },
      {
        lap_number: 2,
        driver_number: 1,
        date_start: "2024-03-02T15:01:30.000Z",
        lap_duration: 88,
        duration_sector_1: null,
        duration_sector_2: null,
        duration_sector_3: null,
        is_pit_out_lap: false,
        i1_speed: null,
        i2_speed: null,
        st_speed: null,
      },
    ];
    const lap1Start = Date.parse("2024-03-02T15:00:00.000Z");
    const lap2Start = Date.parse("2024-03-02T15:01:30.000Z");
    expect(findLapNumberAtTime(laps, lap1Start + 5000)).toBe(1);
    expect(findLapNumberAtTime(laps, lap2Start + 1000)).toBe(2);
    expect(findLapNumberAtTime([], lap1Start)).toBeNull();
  });
});
