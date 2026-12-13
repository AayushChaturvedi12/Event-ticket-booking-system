import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { dateParts, formatPrice } from './lib';
import { Button } from './ui';

export default function BookingsPage({ notify }) {
  const [bookings, setBookings] = useState(null);

  const load = useCallback(async () => {
    try {
      setBookings((await api.myBookings()).bookings);
    } catch (e) {
      notify(e.message, 'error');
    }
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  async function cancel(b) {
    if (!window.confirm(`Cancel ${b.tickets} ticket(s) for ${b.event.name}?`)) return;
    try {
      await api.cancel(b.id);
      notify('Booking cancelled. Your tickets were released.');
      load();
    } catch (e) {
      notify(e.message, 'error');
      load();
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-4xl font-extrabold">My bookings</h1>
      {bookings === null && <p className="mt-6 text-mute">Loading…</p>}
      {bookings?.length === 0 && (
        <p className="mt-6 rounded-2xl border border-dashed border-line p-8 text-center text-mute">
          Nothing booked yet. Head to What's on and grab some tickets.
        </p>
      )}
      <ul className="mt-6 space-y-3">
        {bookings?.map((b) => (
          <li key={b.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-extrabold">{b.event.name}</h3>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                    b.status === 'confirmed' ? 'bg-mint/15 text-mint' : 'bg-line text-mute'
                  }`}
                >
                  {b.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
                </span>
              </div>
              <p className="text-sm text-mute">
                {b.event.venue} · {dateParts(b.event.date).full}
              </p>
              <p className="mt-1 text-sm">
                {b.tickets} ticket{b.tickets > 1 ? 's' : ''} · <span className="font-semibold">{formatPrice(b.totalPrice)}</span>
                <span className="text-mute"> · booked {dateParts(b.bookedAt).full}</span>
              </p>
            </div>
            {b.canCancel && <Button variant="danger" onClick={() => cancel(b)}>Cancel</Button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
