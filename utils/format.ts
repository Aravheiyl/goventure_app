export function initialsFor(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((part) => part.charAt(0).toUpperCase())
    .slice(0, 2)
    .join('');
}

/** Formats a MySQL "YYYY-MM-DD HH:MM:SS" timestamp as e.g. "July 15, 2026". */
export function formatDate(mysqlTimestamp: string): string {
  const date = new Date(mysqlTimestamp.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/** Formats a MySQL timestamp as a day-group label for chat screens: "Today", "Yesterday", "July 10, 2026". */
export function dateLabelFor(mysqlTimestamp: string): string {
  const date = new Date(mysqlTimestamp.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return 'Today';

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}

/** Formats a MySQL timestamp as a plain clock time, e.g. "12:06 AM". */
export function clockTime(mysqlTimestamp: string): string {
  const date = new Date(mysqlTimestamp.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

/** Formats a MySQL timestamp as a short relative label: "9:12 AM", "Yesterday", "Jul 10". */
export function timeAgo(mysqlTimestamp: string): string {
  const date = new Date(mysqlTimestamp.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const isSameDay = date.toDateString() === now.toDateString();
  if (isSameDay) return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
