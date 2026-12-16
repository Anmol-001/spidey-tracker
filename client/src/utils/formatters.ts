/**
 * Formats a Date object or ISO string as a time of day with seconds (e.g. "14:05:09").
 */
export function formatDateTime(dateInput?: string | Date): string {
  if (!dateInput) return 'N/A';
  const date = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

/**
 * Formats uptime in seconds to a human-readable duration string.
 */
export function formatUptime(seconds?: number): string {
  if (seconds === undefined) return '0s';
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  const parts: string[] = [];
  if (hrs > 0) parts.push(`${hrs}h`);
  if (mins > 0) parts.push(`${mins}m`);
  parts.push(`${secs}s`);

  return parts.join(' ');
}

/**
 * Formats an ISO timestamp as a localized date and time (e.g. "3 Dec 2026, 2:05 pm").
 */
export function formatTimestamp(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(iso),
  );
}

/**
 * A calendar day: "12 Dec", with the year when it is not this year ("12 Dec 2025").
 */
export function formatDay(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  }).format(date);
}

const RELATIVE = new Intl.RelativeTimeFormat('en-IN', { numeric: 'auto' });

/**
 * How long ago, for lists: "just now", "20 minutes ago", "yesterday", "4 days ago",
 * then the day itself once it is more than a week old.
 */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const seconds = Math.round((new Date(iso).getTime() - now.getTime()) / 1000);
  const ago = -seconds;
  if (ago < 60) return 'just now';
  if (ago < 3600) return RELATIVE.format(Math.round(seconds / 60), 'minute');
  if (ago < 86400) return RELATIVE.format(Math.round(seconds / 3600), 'hour');
  if (ago < 7 * 86400) return RELATIVE.format(Math.round(seconds / 86400), 'day');
  return formatDay(iso, now);
}
