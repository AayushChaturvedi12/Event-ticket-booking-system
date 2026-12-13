import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { bookingBlockReason, dateParts, formatPrice } from './lib';
import { Button, Field, Modal, inputCls } from './ui';

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre'];
const EMPTY = { name: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

export function TicketCard({ event, children }) {
  const d = dateParts(event.date);
  return (
    <article className="ticket flex overflow-hidden rounded-2xl border border-line bg-card shadow-sm">
      <div className="flex w-[8rem] shrink-0 flex-col items-center justify-center bg-ink px-2 py-4 text-center text-white">
        <span className="font-display text-4xl font-extrabold leading-none">{d.day}</span>
        <span className="mt-1 text-sm font-semibold">{d.month}</span>
        <span className="mt-2 text-xs text-white/70">{d.time}</span>
      </div>
      <div className="perforation flex min-w-0 flex-1 flex-col justify-between gap-3 p-4 pl-6 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <h3 className="truncate text-xl font-extrabold">{event.name}</h3>
          <p className="text-sm text-mute">
            {event.venue} · <span className="capitalize">{event.category}</span> · {event.code}
          </p>
          <p className="mt-2 text-sm">
            <span className="font-semibold">{formatPrice(event.price)}</span>
            <span className="text-mute"> per ticket · </span>
            <span className={event.seatsAvailable <= 5 ? 'font-semibold text-signal-dark' : 'text-mute'}>
              {event.seatsAvailable} left
            </span>
          </p>
        </div>
        <div className="flex shrink-0 gap-2">{children}</div>
      </div>
    </article>
  );
}

function BookModal({ event, onClose, onBooked, notify }) {
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const max = event.seatsAvailable;
  const clamp = (n) => Math.max(1, Math.min(max, n || 1));

  async function confirm() {
    setBusy(true);
    try {
      const { booking } = await api.book(event.id, tickets);
      notify(`Booked ${booking.tickets} ticket${booking.tickets > 1 ? 's' : ''} for ${formatPrice(booking.totalPrice)}`);
      onBooked();
    } catch (e) {
      notify(e.message, 'error');
      onBooked();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Book ${event.name}`} onClose={onClose}>
      <p className="mb-4 text-sm text-mute">
        {dateParts(event.date).full} · {event.venue}
      </p>
      <Field label={`Tickets (up to ${max})`}>
        <div className="flex items-center gap-2">
          <Button variant="ghost" aria-label="Fewer tickets" onClick={() => setTickets(clamp(tickets - 1))}>−</Button>
          <input
            className={`${inputCls} text-center`}
            type="number"
            min={1}
            max={max}
            value={tickets}
            onChange={(e) => setTickets(clamp(parseInt(e.target.value, 10)))}
          />
          <Button variant="ghost" aria-label="More tickets" onClick={() => setTickets(clamp(tickets + 1))}>+</Button>
        </div>
      </Field>
      <p className="my-5 flex items-baseline justify-between border-t border-dashed border-line pt-4">
        <span className="text-mute">Total</span>
        <span className="font-display text-2xl font-extrabold">{formatPrice(event.price * tickets)}</span>
      </p>
      <div className="flex gap-2">
        <Button variant="ghost" onClick={onClose} className="flex-1">Not now</Button>
        <Button onClick={confirm} disabled={busy} className="flex-1">{busy ? 'Booking…' : 'Confirm booking'}</Button>
      </div>
    </Modal>
  );
}

export default function EventsPage({ notify }) {
  const [filters, setFilters] = useState(EMPTY);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(null);
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  const load = useCallback(
    async (f = filters) => {
      setLoading(true);
      try {
        const params = {};
        Object.entries(f).forEach(([k, v]) => {
          if (!v) return;
          params[k] = k === 'from' || k === 'to' ? new Date(v).toISOString() : v;
        });
        const { events } = Object.keys(params).length ? await api.search(params) : await api.events();
        setEvents(events);
      } catch (e) {
        notify(e.message, 'error');
      } finally {
        setLoading(false);
      }
    },
    [filters, notify],
  );

  useEffect(() => { load(EMPTY); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="text-4xl font-extrabold">What's on</h1>
      <form
        onSubmit={(e) => { e.preventDefault(); load(); }}
        className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-card p-4 md:grid-cols-4"
      >
        <Field label="Name"><input className={inputCls} value={filters.name} onChange={set('name')} placeholder="Jazz" /></Field>
        <Field label="Venue"><input className={inputCls} value={filters.venue} onChange={set('venue')} /></Field>
        <Field label="Category">
          <select className={inputCls} value={filters.category} onChange={set('category')}>
            <option value="">Any</option>
            {CATEGORIES.map((c) => <option key={c} value={c} className="capitalize">{c}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-2">
          <Field label="Min price"><input className={inputCls} type="number" min="0" value={filters.minPrice} onChange={set('minPrice')} /></Field>
          <Field label="Max price"><input className={inputCls} type="number" min="0" value={filters.maxPrice} onChange={set('maxPrice')} /></Field>
        </div>
        <Field label="From"><input className={inputCls} type="datetime-local" value={filters.from} onChange={set('from')} /></Field>
        <Field label="To"><input className={inputCls} type="datetime-local" value={filters.to} onChange={set('to')} /></Field>
        <div className="col-span-2 flex items-end gap-2">
          <Button type="submit" variant="dark">Search</Button>
          <Button type="button" variant="ghost" onClick={() => { setFilters(EMPTY); load(EMPTY); }}>Clear</Button>
        </div>
      </form>

      <div className="mt-6 space-y-4" aria-busy={loading}>
        {loading && <p className="text-mute">Loading events…</p>}
        {!loading && events.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line p-8 text-center text-mute">
            No upcoming events match. Try widening your filters.
          </p>
        )}
        {events.map((ev) => {
          const reason = bookingBlockReason(ev);
          return (
            <TicketCard key={ev.id} event={ev}>
              <Button disabled={!!reason} onClick={() => setBooking(ev)}>{reason ?? 'Book'}</Button>
            </TicketCard>
          );
        })}
      </div>

      {booking && (
        <BookModal
          event={booking}
          notify={notify}
          onClose={() => setBooking(null)}
          onBooked={() => { setBooking(null); load(); }}
        />
      )}
    </div>
  );
}
