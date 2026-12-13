import React, { useCallback, useEffect, useState } from 'react';
import { api } from './api';
import { dateParts, formatPrice, toLocalInput } from './lib';
import { Button, Field, Modal, inputCls } from './ui';

const BLANK = { code: '', name: '', venue: '', category: 'concert', date: '', price: '', seats: '' };

function EventForm({ initial, onSave, onClose }) {
  const editing = !!initial;
  const [f, setF] = useState(
    editing ? { ...initial, date: toLocalInput(initial.date) } : BLANK,
  );
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    const body = {
      code: f.code, name: f.name, venue: f.venue, category: f.category,
      date: new Date(f.date).toISOString(), price: Number(f.price),
    };
    if (!editing) body.seats = Number(f.seats);
    onSave(body);
  };
  return (
    <Modal title={editing ? 'Edit event' : 'Add event'} onClose={onClose}>
      <form onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label="Event code"><input className={inputCls} required value={f.code} onChange={set('code')} /></Field>
        <Field label="Category">
          <select className={inputCls} value={f.category} onChange={set('category')}>
            {['concert', 'conference', 'sports', 'theatre'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <div className="col-span-2"><Field label="Name"><input className={inputCls} required value={f.name} onChange={set('name')} /></Field></div>
        <div className="col-span-2"><Field label="Venue"><input className={inputCls} required value={f.venue} onChange={set('venue')} /></Field></div>
        <div className="col-span-2"><Field label="Date and time"><input className={inputCls} type="datetime-local" required value={f.date} onChange={set('date')} /></Field></div>
        <Field label="Ticket price"><input className={inputCls} type="number" min="0" step="0.01" required value={f.price} onChange={set('price')} /></Field>
        {!editing && <Field label="Seats"><input className={inputCls} type="number" min="0" step="1" required value={f.seats} onChange={set('seats')} /></Field>}
        <div className="col-span-2 mt-2 flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">Cancel</Button>
          <Button type="submit" className="flex-1">{editing ? 'Save changes' : 'Add event'}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function AdminPage({ notify }) {
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(null); // null | 'new' | event
  const [seatsFor, setSeatsFor] = useState(null);
  const [seats, setSeats] = useState(10);

  const load = useCallback(async () => {
    try { setEvents((await api.events()).events); } catch (e) { notify(e.message, 'error'); }
  }, [notify]);
  useEffect(() => { load(); }, [load]);

  async function save(body) {
    try {
      form === 'new' ? await api.createEvent(body) : await api.updateEvent(form.id, body);
      notify(form === 'new' ? 'Event added' : 'Event updated');
      setForm(null);
      load();
    } catch (e) { notify(e.message, 'error'); }
  }
  async function remove(ev) {
    if (!window.confirm(`Delete "${ev.name}"? Its bookings will be removed too.`)) return;
    try { await api.deleteEvent(ev.id); notify('Event deleted'); load(); } catch (e) { notify(e.message, 'error'); }
  }
  async function addSeats() {
    try {
      await api.addSeats(seatsFor.id, Number(seats));
      notify(`Added ${seats} seats`);
      setSeatsFor(null);
      load();
    } catch (e) { notify(e.message, 'error'); }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-extrabold">Manage events</h1>
        <Button onClick={() => setForm('new')}>Add event</Button>
      </div>
      <div className="mt-6 overflow-x-auto rounded-2xl border border-line bg-card">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-line text-mute">
            <tr>{['Code', 'Event', 'When', 'Price', 'Seats', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {events.map((ev) => (
              <tr key={ev.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3 font-mono text-xs">{ev.code}</td>
                <td className="px-4 py-3"><div className="font-semibold">{ev.name}</div><div className="text-mute">{ev.venue}</div></td>
                <td className="px-4 py-3">{dateParts(ev.date).full}</td>
                <td className="px-4 py-3">{formatPrice(ev.price)}</td>
                <td className="px-4 py-3">{ev.seatsAvailable}</td>
                <td className="flex justify-end gap-2 px-4 py-3">
                  <Button variant="ghost" onClick={() => { setSeatsFor(ev); setSeats(10); }}>Add seats</Button>
                  <Button variant="ghost" onClick={() => setForm(ev)}>Edit</Button>
                  <Button variant="danger" onClick={() => remove(ev)}>Delete</Button>
                </td>
              </tr>
            ))}
            {events.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-mute">No upcoming events. Add the first one.</td></tr>}
          </tbody>
        </table>
      </div>
      {form && <EventForm initial={form === 'new' ? null : form} onSave={save} onClose={() => setForm(null)} />}
      {seatsFor && (
        <Modal title={`Add seats to ${seatsFor.name}`} onClose={() => setSeatsFor(null)}>
          <Field label="Seats to add">
            <input className={inputCls} type="number" min="1" step="1" value={seats} onChange={(e) => setSeats(e.target.value)} />
          </Field>
          <div className="mt-4 flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setSeatsFor(null)}>Cancel</Button>
            <Button className="flex-1" onClick={addSeats}>Add seats</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}
