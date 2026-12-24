"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts";
import { findSampleIndexAtTime } from "@/lib/playback-engine";
import { formatDurationMs, formatUtcTimestamp } from "@/lib/formatters";
import type { TelemetrySample } from "@/types/telemetry";

interface TelemetryChartsPanelProps {
  samples: readonly TelemetrySample[];
  startMs: number;
  currentTimeMs: number;
}

type ChartWindowMode = "window90s" | "full";

interface SingleChartProps {
  title: string;
  unit: string;
  color: string;
  seriesData: Array<[number, number | null]>;
  cursorX: number;
  xMin: number;
  xMax: number;
  startMs: number;
  step?: "end" | false;
  yMin?: number;
  yMax?: number;
  area?: boolean;
}

function EChartCard({
  title,
  unit,
  color,
  seriesData,
  cursorX,
  xMin,
  xMax,
  startMs,
  step = false,
  yMin,
  yMax,
  area = false,
}: SingleChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const chart = echarts.init(el, undefined, { renderer: "canvas" });
    chartRef.current = chart;

    const handleResize = () => chart.resize();
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart) return;

    chart.setOption(
      {
        animation: false,
        grid: { left: 48, right: 16, top: 14, bottom: 26 },
        tooltip: {
          trigger: "axis",
          backgroundColor: "#191f28",
          borderColor: "#252d3a",
          textStyle: { color: "#f3f5f8", fontSize: 12 },
          formatter: (params: unknown) => {
            const list = Array.isArray(params) ? params : [params];
            const first = list[0] as { data?: [number, number | null] } | undefined;
            if (!first?.data) return "";
            const [relSec, val] = first.data;
            const utcIso = new Date(startMs + relSec * 1000).toISOString();
            const valText = val === null || val === undefined ? "Unavailable" : `${val} ${unit}`;
            return `<div style="font-family:monospace;font-size:11px;">
              <div style="color:#98a3b3;">${formatUtcTimestamp(utcIso)}</div>
              <div style="margin-top:2px;font-weight:600;color:${color};">${title}: ${valText}</div>
            </div>`;
          },
        },
        xAxis: {
          type: "value",
          min: xMin,
          max: xMax,
          axisLine: { lineStyle: { color: "#252d3a" } },
          axisLabel: {
            color: "#687487",
            fontSize: 10,
            formatter: (val: number) => formatDurationMs(val * 1000),
          },
          splitLine: { lineStyle: { color: "#191f28" } },
        },
        yAxis: {
          type: "value",
          min: yMin,
          max: yMax,
          axisLine: { show: false },
          axisLabel: { color: "#687487", fontSize: 10 },
          splitLine: { lineStyle: { color: "#191f28" } },
        },
        series: [
          {
            name: title,
            type: "line",
            data: seriesData,
            showSymbol: false,
            connectNulls: false,
            step: step || undefined,
            lineStyle: { color, width: 1.75 },
            itemStyle: { color },
            areaStyle: area ? { color, opacity: 0.12 } : undefined,
            markLine: {
              symbol: ["none", "none"],
              silent: true,
              animation: false,
              lineStyle: { color: "#f3f5f8", width: 1.2, type: "solid" },
              label: { show: false },
              data: [{ xAxis: cursorX }],
            },
          },
        ],
      },
      { notMerge: false, lazyUpdate: true }
    );
  }, [seriesData, cursorX, xMin, xMax, startMs, title, unit, color, step, yMin, yMax, area]);

  return (
    <div className="rounded-lg border border-[#252d3a] bg-[#12161d] p-3">
      <div className="mb-1 flex items-center justify-between">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#98a3b3]">
          {title}
        </h3>
        <span className="font-mono text-[11px] text-[#687487]">{unit}</span>
      </div>
      <div ref={containerRef} className="h-44 w-full" />
    </div>
  );
}

export function TelemetryChartsPanel({
  samples,
  startMs,
  currentTimeMs,
}: TelemetryChartsPanelProps) {
  const [windowMode, setWindowMode] = useState<ChartWindowMode>("window90s");

  const { visibleSamples, xMin, xMax } = useMemo(() => {
    if (samples.length === 0) {
      return { visibleSamples: [] as TelemetrySample[], xMin: 0, xMax: 60 };
    }

    const totalSec = Math.max(1, (samples[samples.length - 1].timestamp_ms - startMs) / 1000);

    if (windowMode === "full") {
      const maxPoints = 2000;
      const step = Math.max(1, Math.ceil(samples.length / maxPoints));
      const downsampled: TelemetrySample[] = [];
      for (let i = 0; i < samples.length; i += step) {
        downsampled.push(samples[i]);
      }
      return { visibleSamples: downsampled, xMin: 0, xMax: totalSec };
    }

    const windowStartMs = Math.max(startMs, currentTimeMs - 60_000);
    const windowEndMs = Math.min(samples[samples.length - 1].timestamp_ms, windowStartMs + 90_000);
    const startIdx = Math.max(0, findSampleIndexAtTime(samples, windowStartMs));
    const endIdx = Math.min(samples.length - 1, findSampleIndexAtTime(samples, windowEndMs) + 1);

    return {
      visibleSamples: samples.slice(startIdx, endIdx + 1),
      xMin: (windowStartMs - startMs) / 1000,
      xMax: Math.max((windowStartMs - startMs) / 1000 + 10, (windowEndMs - startMs) / 1000),
    };
  }, [samples, startMs, currentTimeMs, windowMode]);

  const cursorX = Math.max(0, (currentTimeMs - startMs) / 1000);

  const speedData = useMemo(
    () =>
      visibleSamples.map((s) => [
        (s.timestamp_ms - startMs) / 1000,
        s.speed_kph,
      ] as [number, number | null]),
    [visibleSamples, startMs]
  );

  const throttleData = useMemo(
    () =>
      visibleSamples.map((s) => [
        (s.timestamp_ms - startMs) / 1000,
        s.throttle_percent,
      ] as [number, number | null]),
    [visibleSamples, startMs]
  );

  const brakeData = useMemo(
    () =>
      visibleSamples.map((s) => [
        (s.timestamp_ms - startMs) / 1000,
        s.brake_raw,
      ] as [number, number | null]),
    [visibleSamples, startMs]
  );

  const rpmData = useMemo(
    () =>
      visibleSamples.map((s) => [
        (s.timestamp_ms - startMs) / 1000,
        s.rpm,
      ] as [number, number | null]),
    [visibleSamples, startMs]
  );

  const gearData = useMemo(
    () =>
      visibleSamples.map((s) => [
        (s.timestamp_ms - startMs) / 1000,
        s.gear,
      ] as [number, number | null]),
    [visibleSamples, startMs]
  );

  return (
    <section aria-label="Telemetry Charts" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[#f3f5f8]">
          Synchronised Telemetry Channels
        </h2>
        <div
          role="group"
          aria-label="Chart time window"
          className="flex items-center rounded-md border border-[#252d3a] bg-[#12161d] p-0.5 text-xs"
        >
          <button
            type="button"
            onClick={() => setWindowMode("window90s")}
            className={`rounded px-2.5 py-1 font-medium transition ${
              windowMode === "window90s"
                ? "bg-sky-500/20 text-sky-300"
                : "text-[#98a3b3] hover:text-[#f3f5f8]"
            }`}
          >
            90s Rolling
          </button>
          <button
            type="button"
            onClick={() => setWindowMode("full")}
            className={`rounded px-2.5 py-1 font-medium transition ${
              windowMode === "full"
                ? "bg-sky-500/20 text-sky-300"
                : "text-[#98a3b3] hover:text-[#f3f5f8]"
            }`}
          >
            Full Session
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
        <EChartCard
          title="Speed"
          unit="km/h"
          color="#38bdf8"
          seriesData={speedData}
          cursorX={cursorX}
          xMin={xMin}
          xMax={xMax}
          startMs={startMs}
          yMin={0}
          area
        />
        <EChartCard
          title="Engine RPM"
          unit="rpm"
          color="#f59e0b"
          seriesData={rpmData}
          cursorX={cursorX}
          xMin={xMin}
          xMax={xMax}
          startMs={startMs}
          yMin={0}
        />
        <EChartCard
          title="Throttle"
          unit="%"
          color="#10b981"
          seriesData={throttleData}
          cursorX={cursorX}
          xMin={xMin}
          xMax={xMax}
          startMs={startMs}
          yMin={0}
          yMax={100}
          area
        />
        <EChartCard
          title="Brake Indicator (Raw)"
          unit="raw (0/100)"
          color="#e11d48"
          seriesData={brakeData}
          cursorX={cursorX}
          xMin={xMin}
          xMax={xMax}
          startMs={startMs}
          step="end"
          yMin={0}
          yMax={105}
          area
        />
        <div className="xl:col-span-2">
          <EChartCard
            title="Gear"
            unit="gear (0 = N)"
            color="#a78bfa"
            seriesData={gearData}
            cursorX={cursorX}
            xMin={xMin}
            xMax={xMax}
            startMs={startMs}
            step="end"
            yMin={0}
            yMax={8}
          />
        </div>
      </div>
    </section>
  );
}
