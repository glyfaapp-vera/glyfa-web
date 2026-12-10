// all formatting is in the browser's local time zone

const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const clock = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });

/** "18 Nov, 9:12 am" */
export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return `${dayMonth.format(date)}, ${clock.format(date).toLowerCase()}`;
}

/** "just now", "5 minutes ago", "yesterday"... then "18 Nov" after a week */
export function formatRelative(iso: string, now: number = Date.now()): string {
  const seconds = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} ${minutes === 1 ? 'minute' : 'minutes'} ago`;
  if (hours < 24) return `${hours} ${hours === 1 ? 'hour' : 'hours'} ago`;
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return dayMonth.format(new Date(iso));
}

/** "4:41 pm" */
export function formatTime(iso: string): string {
  return clock.format(new Date(iso)).toLowerCase();
}

const clock24 = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

/** "Today, 10:42" or "12 Nov, 16:05" */
export function formatDayTime(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const sameDay = date.toDateString() === now.toDateString();
  return `${sameDay ? 'Today' : dayMonth.format(date)}, ${clock24.format(date)}`;
}

/** "today at 09:12", "yesterday at 18:40" or "12 Nov at 16:05", for sign-in lines */
export function formatSignInWhen(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const day =
    date.toDateString() === now.toDateString()
      ? 'today'
      : date.toDateString() === yesterday.toDateString()
        ? 'yesterday'
        : dayMonth.format(date);
  return `${day} at ${clock24.format(date)}`;
}

/** "10:42" */
export function formatClock24(iso: string): string {
  return clock24.format(new Date(iso));
}
