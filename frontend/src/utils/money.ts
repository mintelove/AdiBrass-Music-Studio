export function formatETB(amount: number | undefined | null): string {
  const value = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return `${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value)} ETB`;
}

export function formatDuration(
  dur?: { hours?: number; minutes?: number; totalMinutes?: number } | null
): string {
  if (!dur) return '0m';
  const h = dur.hours || 0;
  const m = dur.minutes || 0;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}
