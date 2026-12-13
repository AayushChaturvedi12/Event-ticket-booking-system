import { Db } from './db';
import { badRequest, conflict, forbidden, notFound } from './errors';

export interface BookingDto {
  id: number;
  userId: number;
  eventId: number;
  tickets: number;
  totalPrice: number;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
}
export interface BookingWithEvent extends BookingDto {
  canCancel: boolean;
  event: { id: number; code: string; name: string; venue: string; category: string; date: string };
}

const toDto = (r: any): BookingDto => ({
  id: r.id, userId: r.user_id, eventId: r.event_id, tickets: r.tickets,
  totalPrice: r.total_price, bookedAt: r.booked_at, status: r.status,
});

const hasStarted = (iso: string) => new Date(iso).getTime() <= Date.now();
/** Round to cents to avoid floating point drift (e.g. 25.5 * 3). */
const money = (n: number) => Math.round(n * 100) / 100;

/** Booking and cancellation. Seat changes and booking rows are written atomically. */
export class BookingService {
  constructor(private db: Db) {}

  book(userId: number, eventId: number, input: unknown): BookingDto {
    const tickets = (input as { tickets?: unknown } | undefined)?.tickets;
    if (typeof tickets !== 'number' || !Number.isInteger(tickets) || tickets < 1) {
      throw badRequest('Number of tickets must be a whole number of at least 1');
    }
    const run = this.db.transaction(() => {
      const ev = this.db.prepare('SELECT * FROM events WHERE id = ?').get(eventId) as any;
      if (!ev) throw notFound('Event not found');
      if (hasStarted(ev.date)) throw conflict('This event has already started and cannot be booked');
      if (tickets > ev.seats_available) {
        throw conflict(`Only ${ev.seats_available} seats available, you asked for ${tickets}`);
      }
      this.db.prepare('UPDATE events SET seats_available = seats_available - ? WHERE id = ?').run(tickets, eventId);
      const info = this.db
        .prepare('INSERT INTO bookings (user_id,event_id,tickets,total_price,booked_at,status) VALUES (?,?,?,?,?,?)')
        .run(userId, eventId, tickets, money(ev.price * tickets), new Date().toISOString(), 'confirmed');
      return toDto(this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(info.lastInsertRowid));
    });
    return run();
  }

  listForUser(userId: number): BookingWithEvent[] {
    const rows = this.db
      .prepare(
        `SELECT b.*, e.code e_code, e.name e_name, e.venue e_venue, e.category e_category, e.date e_date
         FROM bookings b JOIN events e ON e.id = b.event_id
         WHERE b.user_id = ? ORDER BY b.booked_at DESC, b.id DESC`,
      )
      .all(userId) as any[];
    return rows.map((r) => ({
      ...toDto(r),
      canCancel: r.status === 'confirmed' && !hasStarted(r.e_date),
      event: { id: r.event_id, code: r.e_code, name: r.e_name, venue: r.e_venue, category: r.e_category, date: r.e_date },
    }));
  }

  cancel(userId: number, bookingId: number): BookingDto {
    const run = this.db.transaction(() => {
      const b = this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId) as any;
      if (!b) throw notFound('Booking not found');
      if (b.user_id !== userId) throw forbidden('You can only cancel your own bookings');
      if (b.status === 'cancelled') throw conflict('Booking is already cancelled');
      const ev = this.db.prepare('SELECT date FROM events WHERE id = ?').get(b.event_id) as any;
      if (hasStarted(ev.date)) throw conflict('The event has already started; booking cannot be cancelled');
      this.db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(bookingId);
      this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(b.tickets, b.event_id);
      return toDto(this.db.prepare('SELECT * FROM bookings WHERE id = ?').get(bookingId));
    });
    return run();
  }
}
