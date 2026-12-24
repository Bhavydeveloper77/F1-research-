"use client";

import { useEffect, useMemo, useRef } from "react";
import { MapPin } from "lucide-react";
import type { LocationSample } from "@/types/telemetry";

interface TrackPositionPanelProps {
  locations: readonly LocationSample[];
  available: boolean;
  loading: boolean;
  currentLocation: LocationSample | null;
  coordinateNote?: string;
}

export function TrackPositionPanel({
  locations,
  available,
  loading,
  currentLocation,
  coordinateNote,
}: TrackPositionPanelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const bounds = useMemo(() => {
    const valid = locations.filter(
      (pt): pt is LocationSample & { x: number; y: number } =>
        pt.x !== null && pt.y !== null && Number.isFinite(pt.x) && Number.isFinite(pt.y)
    );
    if (valid.length === 0) return null;

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const pt of valid) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    // Downsample path for crisp rendering
    const maxPathPoints = 2500;
    const step = Math.max(1, Math.ceil(valid.length / maxPathPoints));
    const path: Array<{ x: number; y: number }> = [];
    for (let i = 0; i < valid.length; i += step) {
      path.push({ x: valid[i].x, y: valid[i].y });
    }

    return { minX, maxX, minY, maxY, path };
  }, [locations]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bounds) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width === 0 || height === 0) return;

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, width, height);

    const pad = 22;
    const spanX = Math.max(1, bounds.maxX - bounds.minX);
    const spanY = Math.max(1, bounds.maxY - bounds.minY);
    const scale = Math.min((width - pad * 2) / spanX, (height - pad * 2) / spanY);
    const offsetX = (width - spanX * scale) / 2;
    const offsetY = (height - spanY * scale) / 2;

    const project = (x: number, y: number): [number, number] => [
      offsetX + (x - bounds.minX) * scale,
      height - (offsetY + (y - bounds.minY) * scale),
    ];

    // Draw recorded path
    ctx.beginPath();
    bounds.path.forEach((pt, idx) => {
      const [px, py] = project(pt.x, pt.y);
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Draw moving marker
    if (
      currentLocation &&
      currentLocation.x !== null &&
      currentLocation.y !== null
    ) {
      const [mx, my] = project(currentLocation.x, currentLocation.y);
      ctx.beginPath();
      ctx.arc(mx, my, 8, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(56, 189, 248, 0.25)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(mx, my, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }, [bounds, currentLocation]);

  return (
    <section
      aria-label="Approximate Track Position"
      className="flex flex-col rounded-lg border border-[#252d3a] bg-[#12161d] p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-[#f3f5f8]">
            Approximate Position
          </h2>
          <p className="mt-0.5 text-xs text-[#687487]">
            {coordinateNote ||
              "Approximate 3D Cartesian X/Y coordinates (arbitrary origin, not GPS or exact racing line)."}
          </p>
        </div>
        <MapPin className="h-4 w-4 shrink-0 text-sky-400" />
      </div>

      {loading ? (
        <div className="mt-4 flex h-64 items-center justify-center rounded border border-dashed border-[#252d3a] bg-[#0b0d11]/50 text-xs text-[#98a3b3]">
          Loading approximate location samples...
        </div>
      ) : !available || !bounds ? (
        <div className="mt-4 flex h-64 flex-col items-center justify-center rounded border border-dashed border-[#252d3a] bg-[#0b0d11]/50 p-4 text-center">
          <p className="text-sm font-medium text-[#98a3b3]">
            Unavailable for this session
          </p>
          <p className="mt-1 max-w-xs text-xs text-[#687487]">
            No OpenF1 location coordinates were returned for this driver and session. Car telemetry replay continues normally.
          </p>
        </div>
      ) : (
        <div className="mt-3">
          <canvas
            ref={canvasRef}
            className="h-64 w-full rounded border border-[#252d3a] bg-[#0b0d11]"
          />
          <div className="mt-2 flex flex-wrap justify-between gap-2 font-mono text-[11px] text-[#98a3b3] tabular-nums">
            <span>
              X: {currentLocation?.x !== null && currentLocation?.x !== undefined ? currentLocation.x.toFixed(0) : "—"}
            </span>
            <span>
              Y: {currentLocation?.y !== null && currentLocation?.y !== undefined ? currentLocation.y.toFixed(0) : "—"}
            </span>
            <span>
              Z: {currentLocation?.z !== null && currentLocation?.z !== undefined ? currentLocation.z.toFixed(0) : "—"}
            </span>
          </div>
        </div>
      )}
    </section>
  );
}
