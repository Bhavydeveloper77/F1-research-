import type { LapSummary, TelemetrySample } from "@/types/telemetry";

export type PlaybackSpeed = 0.5 | 1 | 2 | 4;
export type PlaybackStatus = "idle" | "ready" | "playing" | "paused" | "completed";

export interface PlaybackBounds {
  startMs: number;
  endMs: number;
  durationMs: number;
}

export function getPlaybackBounds(samples: readonly TelemetrySample[]): PlaybackBounds {
  if (samples.length === 0) {
    return { startMs: 0, endMs: 0, durationMs: 0 };
  }
  const startMs = samples[0].timestamp_ms;
  const endMs = samples[samples.length - 1].timestamp_ms;
  return {
    startMs,
    endMs,
    durationMs: Math.max(0, endMs - startMs),
  };
}

export function clampPlaybackTime(timeMs: number, startMs: number, endMs: number): number {
  if (timeMs <= startMs) return startMs;
  if (timeMs >= endMs) return endMs;
  return timeMs;
}

/**
 * Binary search for the latest sample whose timestamp_ms <= targetMs.
 * Returns -1 when samples is empty.
 */
export function findSampleIndexAtTime<T extends { timestamp_ms: number }>(
  samples: readonly T[],
  targetMs: number
): number {
  const len = samples.length;
  if (len === 0) return -1;
  if (targetMs <= samples[0].timestamp_ms) return 0;
  if (targetMs >= samples[len - 1].timestamp_ms) return len - 1;

  let low = 0;
  let high = len - 1;
  let best = 0;

  while (low <= high) {
    const mid = (low + high) >>> 1;
    const midTs = samples[mid].timestamp_ms;
    if (midTs <= targetMs) {
      best = mid;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return best;
}

/**
 * Derives the current lap number from lap start timestamps when available.
 */
export function findLapNumberAtTime(
  laps: readonly LapSummary[],
  targetMs: number
): number | null {
  if (laps.length === 0) return null;
  let currentLap: number | null = null;
  for (const lap of laps) {
    if (!lap.date_start) continue;
    const lapStartMs = Date.parse(lap.date_start);
    if (Number.isNaN(lapStartMs)) continue;
    if (lapStartMs <= targetMs) {
      currentLap = lap.lap_number;
    } else {
      break;
    }
  }
  return currentLap;
}

/**
 * Advances playback time deterministically by deltaWallMs * speed.
 */
export function advancePlaybackTime(
  currentTimeMs: number,
  deltaWallMs: number,
  speed: PlaybackSpeed,
  endMs: number
): { nextTimeMs: number; completed: boolean } {
  const safeDelta = Math.max(0, deltaWallMs);
  const candidate = currentTimeMs + safeDelta * speed;
  if (candidate >= endMs) {
    return { nextTimeMs: endMs, completed: true };
  }
  return { nextTimeMs: candidate, completed: false };
}
