export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "00:00.0";
  const totalSeconds = Math.floor(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const tenths = Math.floor((ms % 1000) / 100);

  const mm = String(minutes).padStart(2, "0");
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) {
    const hh = String(hours).padStart(2, "0");
    return `${hh}:${mm}:${ss}.${tenths}`;
  }
  return `${mm}:${ss}.${tenths}`;
}

export function formatUtcTimestamp(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toISOString().replace("T", " ").replace("Z", " UTC");
}

export function formatBrakeState(brakeRaw: number | null | undefined): string {
  if (brakeRaw === null || brakeRaw === undefined) return "Unavailable";
  if (brakeRaw > 0) return `Pressed (${brakeRaw})`;
  return "Not pressed (0)";
}

export function formatNullableNumber(
  value: number | null | undefined,
  suffix = "",
  decimals = 0
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "—";
  const formatted = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
  return suffix ? `${formatted} ${suffix}` : formatted;
}

export function formatLapDuration(seconds: number | null | undefined): string {
  if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return "—";
  const mins = Math.floor(seconds / 60);
  const rem = (seconds % 60).toFixed(3).padStart(6, "0");
  return mins > 0 ? `${mins}:${rem}` : `${rem}s`;
}
