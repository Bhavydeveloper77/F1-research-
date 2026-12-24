"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  advancePlaybackTime,
  clampPlaybackTime,
  findLapNumberAtTime,
  findSampleIndexAtTime,
  getPlaybackBounds,
  type PlaybackSpeed,
  type PlaybackStatus,
} from "@/lib/playback-engine";
import type { LapSummary, LocationSample, TelemetrySample } from "@/types/telemetry";

export interface PlaybackState {
  status: PlaybackStatus;
  speed: PlaybackSpeed;
  currentTimeMs: number;
  startMs: number;
  endMs: number;
  elapsedMs: number;
  durationMs: number;
  progressRatio: number;
  currentIndex: number;
  currentSample: TelemetrySample | null;
  currentLocationIndex: number;
  currentLocation: LocationSample | null;
  currentLapNumber: number | null;
}

export interface PlaybackControls {
  play: () => void;
  pause: () => void;
  restart: () => void;
  seekToElapsedMs: (elapsedMs: number) => void;
  seekToRatio: (ratio: number) => void;
  setSpeed: (speed: PlaybackSpeed) => void;
}

export function usePlaybackEngine(
  samples: readonly TelemetrySample[],
  locations: readonly LocationSample[],
  laps: readonly LapSummary[]
): PlaybackState & PlaybackControls {
  const bounds = useMemo(() => getPlaybackBounds(samples), [samples]);

  const [status, setStatus] = useState<PlaybackStatus>("idle");
  const [speed, setSpeedState] = useState<PlaybackSpeed>(1);
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(0);

  const rafIdRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number | null>(null);
  const currentTimeRef = useRef<number>(0);
  const speedRef = useRef<PlaybackSpeed>(1);
  const statusRef = useRef<PlaybackStatus>("idle");

  const stopLoop = useCallback(() => {
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current);
      rafIdRef.current = null;
    }
    lastFrameTimeRef.current = null;
  }, []);

  // Reset playback cleanly whenever the loaded telemetry dataset changes
  useEffect(() => {
    stopLoop();
    if (samples.length === 0) {
      currentTimeRef.current = 0;
      statusRef.current = "idle";
      setCurrentTimeMs(0);
      setStatus("idle");
      return;
    }
    currentTimeRef.current = bounds.startMs;
    statusRef.current = "ready";
    setCurrentTimeMs(bounds.startMs);
    setStatus("ready");
  }, [samples, bounds.startMs, stopLoop]);

  useEffect(() => {
    return () => {
      stopLoop();
    };
  }, [stopLoop]);

  const runTick = useCallback(
    (now: number) => {
      if (statusRef.current !== "playing") {
        stopLoop();
        return;
      }
      if (lastFrameTimeRef.current === null) {
        lastFrameTimeRef.current = now;
      }
      const deltaWallMs = now - lastFrameTimeRef.current;
      lastFrameTimeRef.current = now;

      const { nextTimeMs, completed } = advancePlaybackTime(
        currentTimeRef.current,
        deltaWallMs,
        speedRef.current,
        bounds.endMs
      );

      currentTimeRef.current = nextTimeMs;
      setCurrentTimeMs(nextTimeMs);

      if (completed) {
        statusRef.current = "completed";
        setStatus("completed");
        stopLoop();
        return;
      }

      rafIdRef.current = requestAnimationFrame(runTick);
    },
    [bounds.endMs, stopLoop]
  );

  const play = useCallback(() => {
    if (samples.length === 0) return;
    if (statusRef.current === "playing") return;

    if (statusRef.current === "completed" || currentTimeRef.current >= bounds.endMs) {
      currentTimeRef.current = bounds.startMs;
      setCurrentTimeMs(bounds.startMs);
    }

    statusRef.current = "playing";
    setStatus("playing");
    lastFrameTimeRef.current = null;
    stopLoop();
    statusRef.current = "playing";
    rafIdRef.current = requestAnimationFrame(runTick);
  }, [samples.length, bounds.startMs, bounds.endMs, runTick, stopLoop]);

  const pause = useCallback(() => {
    if (statusRef.current !== "playing") return;
    stopLoop();
    statusRef.current = "paused";
    setStatus("paused");
  }, [stopLoop]);

  const restart = useCallback(() => {
    if (samples.length === 0) return;
    stopLoop();
    currentTimeRef.current = bounds.startMs;
    setCurrentTimeMs(bounds.startMs);
    statusRef.current = "ready";
    setStatus("ready");
  }, [samples.length, bounds.startMs, stopLoop]);

  const seekToElapsedMs = useCallback(
    (elapsedMs: number) => {
      if (samples.length === 0) return;
      const target = clampPlaybackTime(bounds.startMs + elapsedMs, bounds.startMs, bounds.endMs);
      currentTimeRef.current = target;
      setCurrentTimeMs(target);
      if (target >= bounds.endMs) {
        stopLoop();
        statusRef.current = "completed";
        setStatus("completed");
      } else if (statusRef.current === "completed" || statusRef.current === "idle") {
        statusRef.current = "paused";
        setStatus("paused");
      }
    },
    [samples.length, bounds.startMs, bounds.endMs, stopLoop]
  );

  const seekToRatio = useCallback(
    (ratio: number) => {
      const clampedRatio = Math.max(0, Math.min(1, ratio));
      seekToElapsedMs(clampedRatio * bounds.durationMs);
    },
    [bounds.durationMs, seekToElapsedMs]
  );

  const setSpeed = useCallback((nextSpeed: PlaybackSpeed) => {
    speedRef.current = nextSpeed;
    setSpeedState(nextSpeed);
  }, []);

  const currentIndex = useMemo(
    () => findSampleIndexAtTime(samples, currentTimeMs),
    [samples, currentTimeMs]
  );
  const currentSample = currentIndex >= 0 ? samples[currentIndex] : null;

  const currentLocationIndex = useMemo(
    () => findSampleIndexAtTime(locations, currentTimeMs),
    [locations, currentTimeMs]
  );
  const currentLocation = currentLocationIndex >= 0 ? locations[currentLocationIndex] : null;

  const currentLapNumber = useMemo(
    () => (samples.length > 0 ? findLapNumberAtTime(laps, currentTimeMs) : null),
    [laps, currentTimeMs, samples.length]
  );

  const elapsedMs = samples.length > 0 ? Math.max(0, currentTimeMs - bounds.startMs) : 0;
  const progressRatio =
    bounds.durationMs > 0 ? Math.max(0, Math.min(1, elapsedMs / bounds.durationMs)) : 0;

  return {
    status,
    speed,
    currentTimeMs,
    startMs: bounds.startMs,
    endMs: bounds.endMs,
    elapsedMs,
    durationMs: bounds.durationMs,
    progressRatio,
    currentIndex,
    currentSample,
    currentLocationIndex,
    currentLocation,
    currentLapNumber,
    play,
    pause,
    restart,
    seekToElapsedMs,
    seekToRatio,
    setSpeed,
  };
}
