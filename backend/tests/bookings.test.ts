import request from 'supertest';
import { buildTestApp, futureDate, registerAndLogin, sampleEvent } from './helpers';

describe('Bookings API', () => {
  const { app, db } = buildTestApp();
  let admin: string, alice: string, bob: string;
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const mkEvent = async (over: Record<string, unknown> = {}) =>
    (await request(app).post('/api/events').set(auth(admin)).send(sampleEvent(over))).body.event;
  const book = (t: string, id: number, body: unknown) =>
    request(app).post(`/api/events/${id}/book`).set(auth(t)).send(body as object);
  const seatsOf = (id: number) => (db.prepare('SELECT seats_available s FROM events WHERE id=?').get(id) as any).s;

  beforeAll(async () => {
    admin = await registerAndLogin(app, 'admin@example.com', true);
    alice = await registerAndLogin(app, 'alice@example.com');
    bob = await registerAndLogin(app, 'bob@example.com');
  });

  describe('booking tickets', () => {
    it('books tickets, stores the record and reduces seats', async () => {
      const ev = await mkEvent({ code: 'B1', price: 25.5, seats: 10 });
      const res = await book(alice, ev.id, { tickets: 3 });
      expect(res.status).toBe(201);
      expect(res.body.booking).toMatchObject({
        eventId: ev.id, tickets: 3, totalPrice: 76.5, status: 'confirmed',
      });
      expect(res.body.booking.bookedAt).toBeDefined();
      expect(seatsOf(ev.id)).toBe(7);
    });

    it('locks in the ticket price at booking time', async () => {
      const ev = await mkEvent({ code: 'B2', price: 10 });
      const { body } = await book(alice, ev.id, { tickets: 2 });
      await request(app).put(`/api/events/${ev.id}`).set(auth(admin)).send({ price: 500 });
      const mine = await request(app).get('/api/bookings/me').set(auth(alice));
      const found = mine.body.bookings.find((b: any) => b.id === body.booking.id);
      expect(found.totalPrice).toBe(20);
    });

    it.each([[0], [-2], [1.5], ['2'], [null], [undefined]])('rejects invalid ticket count %p and leaves seats unchanged', async (tickets) => {
      const ev = await mkEvent({ code: `INV-${String(tickets)}`, seats: 5 });
      const res = await book(alice, ev.id, { tickets });
      expect(res.status).toBe(400);
      expect(res.body.error).toBeDefined();
      expect(seatsOf(ev.id)).toBe(5);
    });

    it('rejects more tickets than seats available', async () => {
      const ev = await mkEvent({ code: 'B3', seats: 2 });
      const res = await book(alice, ev.id, { tickets: 3 });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/seats/i);
      expect(seatsOf(ev.id)).toBe(2);
    });

    it('allows booking exactly the remaining seats, then reports sold out', async () => {
      const ev = await mkEvent({ code: 'B4', seats: 2 });
      expect((await book(alice, ev.id, { tickets: 2 })).status).toBe(201);
      expect(seatsOf(ev.id)).toBe(0);
      expect((await book(bob, ev.id, { tickets: 1 })).status).toBe(409);
    });

    it('rejects booking an event that already started', async () => {
      const ev = await mkEvent({ code: 'B5' });
      db.prepare('UPDATE events SET date = ? WHERE id = ?').run(new Date(Date.now() - 1000).toISOString(), ev.id);
      const res = await book(alice, ev.id, { tickets: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/started|passed|past/i);
    });

    it('returns 404 for an unknown event and 401 without a token', async () => {
      expect((await book(alice, 9999, { tickets: 1 })).status).toBe(404);
      expect((await request(app).post('/api/events/1/book').send({ tickets: 1 })).status).toBe(401);
    });
  });

  describe('add seats (admin)', () => {
    it('adds seats and rejects invalid amounts and non-admins', async () => {
      const ev = await mkEvent({ code: 'A1', seats: 5 });
      const ok = await request(app).post(`/api/events/${ev.id}/add-seats`).set(auth(admin)).send({ seats: 50 });
      expect(ok.status).toBe(200);
      expect(ok.body.event.seatsAvailable).toBe(55);
      expect((await request(app).post(`/api/events/${ev.id}/add-seats`).set(auth(admin)).send({ seats: 0 })).status).toBe(400);
      expect((await request(app).post(`/api/events/${ev.id}/add-seats`).set(auth(alice)).send({ seats: 5 })).status).toBe(403);
    });
  });

  describe('my bookings', () => {
    it("lists only the caller's bookings with event details, newest first", async () => {
      const ev = await mkEvent({ code: 'M1', name: 'Mine' });
      await book(bob, ev.id, { tickets: 1 });
      await book(bob, ev.id, { tickets: 2 });
      const res = await request(app).get('/api/bookings/me').set(auth(bob));
      expect(res.status).toBe(200);
      expect(res.body.bookings.length).toBe(2);
      expect(res.body.bookings[0].tickets).toBe(2);
      expect(res.body.bookings[0].event).toMatchObject({ name: 'Mine', code: 'M1' });
      expect(res.body.bookings[0].canCancel).toBe(true);
    });
  });

  describe('cancellation', () => {
    it('cancels, returns tickets to seats, and cannot be cancelled twice', async () => {
      const ev = await mkEvent({ code: 'C1', seats: 10 });
      const { body } = await book(alice, ev.id, { tickets: 4 });
      expect(seatsOf(ev.id)).toBe(6);
      const res = await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(auth(alice));
      expect(res.status).toBe(200);
      expect(res.body.booking.status).toBe('cancelled');
      expect(seatsOf(ev.id)).toBe(10);
      const again = await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(auth(alice));
      expect(again.status).toBe(409);
      expect(seatsOf(ev.id)).toBe(10);
    });

    it("forbids cancelling someone else's booking (even for admins)", async () => {
      const ev = await mkEvent({ code: 'C2' });
      const { body } = await book(alice, ev.id, { tickets: 1 });
      expect((await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(auth(bob))).status).toBe(403);
      expect((await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(auth(admin))).status).toBe(403);
    });

    it('cannot cancel once the event has started', async () => {
      const ev = await mkEvent({ code: 'C3', seats: 5 });
      const { body } = await book(alice, ev.id, { tickets: 1 });
      db.prepare('UPDATE events SET date = ? WHERE id = ?').run(new Date(Date.now() - 1000).toISOString(), ev.id);
      const res = await request(app).post(`/api/bookings/${body.booking.id}/cancel`).set(auth(alice));
      expect(res.status).toBe(409);
      expect(seatsOf(ev.id)).toBe(4);
      const mine = await request(app).get('/api/bookings/me').set(auth(alice));
      expect(mine.body.bookings.find((b: any) => b.id === body.booking.id).canCancel).toBe(false);
    });

    it('returns 404 for an unknown booking', async () => {
      expect((await request(app).post('/api/bookings/9999/cancel').set(auth(alice))).status).toBe(404);
    });
  });

  it('deleting an event removes its bookings', async () => {
    const ev = await mkEvent({ code: 'D1', date: futureDate(2) });
    await book(alice, ev.id, { tickets: 1 });
    expect((await request(app).delete(`/api/events/${ev.id}`).set(auth(admin))).status).toBe(204);
    const mine = await request(app).get('/api/bookings/me').set(auth(alice));
    expect(mine.body.bookings.some((b: any) => b.eventId === ev.id)).toBe(false);
  });
});
