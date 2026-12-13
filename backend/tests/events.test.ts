import request from 'supertest';
import { buildTestApp, futureDate, pastDate, registerAndLogin, sampleEvent } from './helpers';

describe('Events API', () => {
  const { app } = buildTestApp();
  let admin: string;
  let user: string;
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });

  beforeAll(async () => {
    admin = await registerAndLogin(app, 'admin@example.com', true);
    user = await registerAndLogin(app, 'user@example.com');
  });

  it('lets an admin create an event', async () => {
    const res = await request(app).post('/api/events').set(auth(admin)).send(sampleEvent());
    expect(res.status).toBe(201);
    expect(res.body.event).toMatchObject({
      code: 'EVT-001', name: 'Rock Night', venue: 'Arena One', category: 'concert', price: 50, seatsAvailable: 10,
    });
    expect(res.body.event.id).toBeDefined();
  });

  it('forbids regular users from creating events', async () => {
    const res = await request(app).post('/api/events').set(auth(user)).send(sampleEvent({ code: 'X' }));
    expect(res.status).toBe(403);
  });

  it('rejects a duplicate event code with a clear error', async () => {
    const res = await request(app).post('/api/events').set(auth(admin)).send(sampleEvent());
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/code/i);
  });

  it.each([
    ['missing name', { name: '' }],
    ['negative price', { price: -1 }],
    ['non-integer seats', { seats: 2.5 }],
    ['bad date', { date: 'tomorrow-ish' }],
  ])('rejects invalid event: %s', async (_l, over) => {
    const res = await request(app).post('/api/events').set(auth(admin)).send(sampleEvent({ code: 'BAD', ...over }));
    expect(res.status).toBe(400);
  });

  it('lists only upcoming events, soonest first', async () => {
    await request(app).post('/api/events').set(auth(admin)).send(sampleEvent({ code: 'LATER', name: 'Later', date: futureDate(30) }));
    await request(app).post('/api/events').set(auth(admin)).send(sampleEvent({ code: 'OLD', name: 'Old', date: pastDate(3) }));
    const res = await request(app).get('/api/events').set(auth(user));
    expect(res.status).toBe(200);
    const codes = res.body.events.map((e: any) => e.code);
    expect(codes).not.toContain('OLD');
    expect(codes.indexOf('EVT-001')).toBeLessThan(codes.indexOf('LATER'));
  });

  describe('search', () => {
    beforeAll(async () => {
      const mk = (o: Record<string, unknown>) => request(app).post('/api/events').set(auth(admin)).send(sampleEvent(o));
      await mk({ code: 'S1', name: 'Jazz Evening', venue: 'Blue Hall', category: 'concert', price: 20, date: futureDate(3) });
      await mk({ code: 'S2', name: 'Tech Summit', venue: 'Expo Centre', category: 'conference', price: 200, date: futureDate(60) });
      await mk({ code: 'S3', name: 'Derby Match', venue: 'Blue Stadium', category: 'sports', price: 80, date: futureDate(20) });
    });
    const search = async (q: string) =>
      (await request(app).get(`/api/events/search?${q}`).set(auth(user))).body.events.map((e: any) => e.code).sort();

    it('by name (case-insensitive, partial)', async () => expect(await search('name=jazz')).toEqual(['S1']));
    it('by venue', async () => expect(await search('venue=blue')).toEqual(['S1', 'S3']));
    it('by category', async () => expect(await search('category=conference')).toEqual(['S2']));
    it('by price range', async () => expect(await search('minPrice=50&maxPrice=100')).toEqual(['EVT-001', 'LATER', 'S3']));
    it('by date range', async () => {
      const from = encodeURIComponent(futureDate(10));
      const to = encodeURIComponent(futureDate(40));
      expect(await search(`from=${from}&to=${to}`)).toEqual(['LATER', 'S3']);
    });
    it('combines filters', async () => expect(await search('venue=blue&category=sports')).toEqual(['S3']));
    it('rejects an invalid price', async () => {
      const res = await request(app).get('/api/events/search?minPrice=abc').set(auth(user));
      expect(res.status).toBe(400);
    });
  });

  describe('update and delete', () => {
    let id: number;
    beforeAll(async () => {
      const res = await request(app).post('/api/events').set(auth(admin)).send(sampleEvent({ code: 'UPD', name: 'Updatable' }));
      id = res.body.event.id;
    });

    it('admin can update details', async () => {
      const res = await request(app).put(`/api/events/${id}`).set(auth(admin)).send({ name: 'Renamed', price: 99 });
      expect(res.status).toBe(200);
      expect(res.body.event).toMatchObject({ name: 'Renamed', price: 99, code: 'UPD' });
    });

    it('rejects updating to another event\'s code', async () => {
      const res = await request(app).put(`/api/events/${id}`).set(auth(admin)).send({ code: 'EVT-001' });
      expect(res.status).toBe(409);
    });

    it('allows keeping its own code', async () => {
      const res = await request(app).put(`/api/events/${id}`).set(auth(admin)).send({ code: 'UPD' });
      expect(res.status).toBe(200);
    });

    it('forbids users from updating or deleting', async () => {
      expect((await request(app).put(`/api/events/${id}`).set(auth(user)).send({ name: 'x' })).status).toBe(403);
      expect((await request(app).delete(`/api/events/${id}`).set(auth(user))).status).toBe(403);
    });

    it('returns 404 for unknown events', async () => {
      expect((await request(app).put('/api/events/9999').set(auth(admin)).send({ name: 'x' })).status).toBe(404);
      expect((await request(app).delete('/api/events/9999').set(auth(admin))).status).toBe(404);
    });

    it('admin can delete', async () => {
      expect((await request(app).delete(`/api/events/${id}`).set(auth(admin))).status).toBe(204);
      expect((await request(app).put(`/api/events/${id}`).set(auth(admin)).send({ name: 'x' })).status).toBe(404);
    });
  });
});
