/** Pure helpers shared by the UI (kept side-effect free so they are easy to test). */

export const hasStarted = (iso, now = Date.now()) => new Date(iso).getTime() <= now;

/** Why an event cannot be booked, or null when it can. */
export function bookingBlockReason(event, now = Date.now()) {
  if (hasStarted(event.date, now)) return 'Started';
  if (event.seatsAvailable <= 0) return 'Sold out';
  return null;
}

export const formatPrice = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);

export function dateParts(iso) {
  const d = new Date(iso);
  return {
    day: d.toLocaleDateString('en-GB', { day: '2-digit' }),
    month: d.toLocaleDateString('en-GB', { month: 'short' }),
    time: d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }),
    full: d.toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }),
  };
}

/** Converts an ISO string to the value format of <input type="datetime-local">. */
export const toLocalInput = (iso) => {
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
