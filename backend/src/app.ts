import cors from 'cors';
import express from 'express';
import { AuthConfig, AuthService } from './authService';
import { BookingService } from './bookingService';
import { Db } from './db';
import { badRequest } from './errors';
import { EventService } from './eventService';
import { errorHandler, requireAdmin, requireAuth } from './middleware';

/** Composes the Express application from its collaborators. */
export function createApp(db: Db, config: AuthConfig) {
  const app = express();
  app.use(cors());
  app.use(express.json());

  const auth = new AuthService(db, config);

  app.post('/api/auth/register', (req, res) => res.status(201).json({ user: auth.register(req.body) }));
  app.post('/api/auth/login', (req, res) => res.json(auth.login(req.body)));

  const events = new EventService(db);
  const bookings = new BookingService(db);
  const id = (v: string) => {
    const n = Number(v);
    if (!Number.isInteger(n)) throw badRequest('Invalid id');
    return n;
  };

  app.use('/api/events', requireAuth(auth));
  app.use('/api/bookings', requireAuth(auth));

  app.post('/api/events', requireAdmin, (req, res) => res.status(201).json({ event: events.create(req.body) }));
  app.get('/api/events', (_req, res) => res.json({ events: events.listUpcoming() }));
  // Must be registered before /:id routes so "search" is not parsed as an id.
  app.get('/api/events/search', (req, res) => res.json({ events: events.search(req.query) }));
  app.put('/api/events/:id', requireAdmin, (req, res) => res.json({ event: events.update(id(req.params.id), req.body) }));
  app.delete('/api/events/:id', requireAdmin, (req, res) => {
    events.delete(id(req.params.id));
    res.status(204).end();
  });
  app.post('/api/events/:id/add-seats', requireAdmin, (req, res) =>
    res.json({ event: events.addSeats(id(req.params.id), req.body) }));

  app.post('/api/events/:id/book', (req, res) =>
    res.status(201).json({ booking: bookings.book(req.auth!.sub, id(req.params.id), req.body) }));
  app.get('/api/bookings/me', (req, res) => res.json({ bookings: bookings.listForUser(req.auth!.sub) }));
  app.post('/api/bookings/:id/cancel', (req, res) =>
    res.json({ booking: bookings.cancel(req.auth!.sub, id(req.params.id)) }));

  app.use(errorHandler);
  return app;
}
