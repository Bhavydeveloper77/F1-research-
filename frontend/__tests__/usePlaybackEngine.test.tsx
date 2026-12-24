import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { usePlaybackEngine } from "@/hooks/usePlaybackEngine";
import type { TelemetrySample } from "@/types/telemetry";

const FIXTURE_SAMPLES: TelemetrySample[] = [
  {
    timestamp: "2024-03-02T15:00:00.000Z",
    timestamp_ms: 10_000,
    driver_number: 55,
    speed_kph: 120,
    throttle_percent: 60,
    brake_raw: 0,
    rpm: 8500,
    gear: 3,
    drs_raw: 0,
    drs_label: "Off / Closed",
    source: "fixture",
  },
  {
    timestamp: "2024-03-02T15:00:01.000Z",
    timestamp_ms: 11_000,
    driver_number: 55,
    speed_kph: 240,
    throttle_percent: 100,
    brake_raw: 0,
    rpm: 11500,
    gear: 6,
    drs_raw: 12,
    drs_label: "Active / On",
    source: "fixture",
  },
  {
    timestamp: "2024-03-02T15:00:02.000Z",
    timestamp_ms: 12_000,
    driver_number: 55,
    speed_kph: 90,
    throttle_percent: 0,
    brake_raw: 100,
    rpm: 6200,
    gear: 2,
    drs_raw: 0,
    drs_label: "Off / Closed",
    source: "fixture",
  },
];

describe("usePlaybackEngine", () => {
  let rafCallbacks: Array<(time: number) => void> = [];

  beforeEach(() => {
    rafCallbacks = [];
    vi.stubGlobal("requestAnimationFrame", (cb: (time: number) => void) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("supports play, pause, resume, seek, speed change, restart, and completion", () => {
    const { result } = renderHook(() => usePlaybackEngine(FIXTURE_SAMPLES, [], []));

    expect(result.current.status).toBe("ready");
    expect(result.current.currentSample?.speed_kph).toBe(120);

    // Play & advance 1000ms at 1x -> reaches sample 1 (11_000ms)
    act(() => result.current.play());
    expect(result.current.status).toBe("playing");

    act(() => {
      const cb1 = rafCallbacks.shift();
      cb1?.(100);
    });
    act(() => {
      const cb2 = rafCallbacks.shift();
      cb2?.(1100);
    });

    expect(result.current.currentTimeMs).toBe(11_000);
    expect(result.current.currentSample?.speed_kph).toBe(240);

    // Pause keeps position
    act(() => result.current.pause());
    expect(result.current.status).toBe("paused");
    expect(result.current.currentTimeMs).toBe(11_000);

    // Speed change does not jump
    act(() => result.current.setSpeed(2));
    expect(result.current.speed).toBe(2);
    expect(result.current.currentTimeMs).toBe(11_000);

    // Resume and advance 500ms at 2x -> +1000ms -> completes at 12_000ms
    act(() => result.current.play());
    act(() => {
      const cb3 = rafCallbacks.shift();
      cb3?.(2000);
    });
    act(() => {
      const cb4 = rafCallbacks.shift();
      cb4?.(2500);
    });

    expect(result.current.status).toBe("completed");
    expect(result.current.currentTimeMs).toBe(12_000);
    expect(result.current.currentSample?.brake_raw).toBe(100);

    // Seek & Restart
    act(() => result.current.seekToRatio(0.5));
    expect(result.current.currentTimeMs).toBe(11_000);
    expect(result.current.status).toBe("paused");

    act(() => result.current.restart());
    expect(result.current.status).toBe("ready");
    expect(result.current.currentTimeMs).toBe(10_000);
  });

  it("resets cleanly when dataset is cleared", () => {
    const { result, rerender } = renderHook(
      ({ samples }) => usePlaybackEngine(samples, [], []),
      { initialProps: { samples: FIXTURE_SAMPLES } }
    );

    act(() => result.current.seekToElapsedMs(1000));
    expect(result.current.currentTimeMs).toBe(11_000);

    rerender({ samples: [] });
    expect(result.current.status).toBe("idle");
    expect(result.current.currentSample).toBeNull();
  });
});
