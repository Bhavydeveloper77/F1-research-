"use client";

import { Pause, Play, RotateCcw } from "lucide-react";
import { formatDurationMs, formatUtcTimestamp } from "@/lib/formatters";
import type { PlaybackSpeed, PlaybackStatus } from "@/lib/playback-engine";

interface ReplayControlPanelProps {
  status: PlaybackStatus;
  speed: PlaybackSpeed;
  elapsedMs: number;
  durationMs: number;
  progressRatio: number;
  currentTimestampIso: string | null;
  disabled: boolean;
  onPlay: () => void;
  onPause: () => void;
  onRestart: () => void;
  onSeekRatio: (ratio: number) => void;
  onSpeedChange: (speed: PlaybackSpeed) => void;
}

const SPEEDS: PlaybackSpeed[] = [0.5, 1, 2, 4];

export function ReplayControlPanel({
  status,
  speed,
  elapsedMs,
  durationMs,
  progressRatio,
  currentTimestampIso,
  disabled,
  onPlay,
  onPause,
  onRestart,
  onSeekRatio,
  onSpeedChange,
}: ReplayControlPanelProps) {
  const isPlaying = status === "playing";
  const isCompleted = status === "completed";

  return (
    <section
      aria-label="Replay Controls"
      className="rounded-lg border border-[#252d3a] bg-[#12161d] p-3.5 sm:p-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {isPlaying ? (
            <button
              type="button"
              onClick={onPause}
              disabled={disabled}
              aria-label="Pause replay"
              className="inline-flex items-center gap-2 rounded-md bg-sky-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Pause className="h-4 w-4" />
              Pause
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlay}
              disabled={disabled}
              aria-label={isCompleted ? "Replay from start" : "Play replay"}
              className="inline-flex items-center gap-2 rounded-md bg-sky-500 px-3.5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Play className="h-4 w-4" />
              {isCompleted ? "Replay" : status === "paused" ? "Resume" : "Play"}
            </button>
          )}

          <button
            type="button"
            onClick={onRestart}
            disabled={disabled}
            aria-label="Restart replay"
            className="inline-flex items-center gap-1.5 rounded-md border border-[#252d3a] bg-[#191f28] px-3 py-2 text-sm font-medium text-[#f3f5f8] transition hover:border-slate-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </button>

          <div
            role="group"
            aria-label="Playback speed"
            className="ml-1 flex items-center rounded-md border border-[#252d3a] bg-[#191f28] p-0.5"
          >
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                disabled={disabled}
                onClick={() => onSpeedChange(s)}
                className={`rounded px-2.5 py-1 font-mono text-xs font-medium transition ${
                  speed === s
                    ? "bg-sky-500/20 text-sky-300"
                    : "text-[#98a3b3] hover:text-[#f3f5f8]"
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {s}×
              </button>
            ))}
          </div>

          {isCompleted && (
            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-xs font-medium text-emerald-300">
              Replay Completed
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#98a3b3]">
          <div>
            <span className="uppercase tracking-wider text-[#687487]">Source UTC: </span>
            <span className="font-mono text-[#f3f5f8] tabular-nums">
              {disabled ? "—" : formatUtcTimestamp(currentTimestampIso)}
            </span>
          </div>
          <div className="font-mono tabular-nums text-[#f3f5f8]">
            {disabled
              ? "00:00.0 / 00:00.0"
              : `${formatDurationMs(elapsedMs)} / ${formatDurationMs(durationMs)}`}
          </div>
        </div>
      </div>

      <div className="mt-3">
        <input
          type="range"
          min={0}
          max={1000}
          value={disabled ? 0 : Math.round(progressRatio * 1000)}
          disabled={disabled || durationMs === 0}
          aria-label="Replay timeline scrubber"
          onChange={(e) => {
            onSeekRatio(Number(e.target.value) / 1000);
          }}
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#191f28] accent-sky-400 disabled:cursor-not-allowed disabled:opacity-40"
        />
      </div>
    </section>
  );
}
