import { z } from 'zod';
import { Db } from './db';
import { badRequest, conflict, notFound } from './errors';

export interface EventDto {
  id: number;
  code: string;
  name: string;
  venue: string;
  category: string;
  date: string;
  price: number;
  seatsAvailable: number;
}

const isoDate = z
  .string()
  .refine((s) => !Number.isNaN(Date.parse(s)), 'Date must be a valid date and time')
  .transform((s) => new Date(s).toISOString());

const eventFields = {
  code: z.string().trim().min(1, 'Event code is required'),
  name: z.string().trim().min(1, 'Name is required'),
  venue: z.string().trim().min(1, 'Venue is required'),
  category: z.string().trim().min(1, 'Category is required').transform((s) => s.toLowerCase()),
  date: isoDate,
  price: z.number({ error: 'Price must be a number' }).min(0, 'Price cannot be negative'),
};
const createSchema = z.object({
  ...eventFields,
  seats: z.number().int('Seats must be a whole number').min(0, 'Seats cannot be negative'),
});
const updateSchema = z.object(eventFields).partial();

const searchSchema = z.object({
  name: z.string().optional(),
  venue: z.string().optional(),
  category: z.string().optional(),
  from: isoDate.optional(),
  to: isoDate.optional(),
  minPrice: z.coerce.number({ error: 'minPrice must be a number' }).optional(),
  maxPrice: z.coerce.number({ error: 'maxPrice must be a number' }).optional(),
});

const toDto = (r: any): EventDto => ({
  id: r.id, code: r.code, name: r.name, venue: r.venue, category: r.category,
  date: r.date, price: r.price, seatsAvailable: r.seats_available,
});

const firstIssue = (e: z.ZodError) => e.issues[0].message;

/** Event catalogue management: CRUD, listing and search. */
export class EventService {
  constructor(private db: Db) {}

  create(input: unknown): EventDto {
    const p = createSchema.safeParse(input);
    if (!p.success) throw badRequest(firstIssue(p.error));
    const e = p.data;
    this.assertCodeFree(e.code);
    const info = this.db
      .prepare('INSERT INTO events (code,name,venue,category,date,price,seats_available) VALUES (?,?,?,?,?,?,?)')
      .run(e.code, e.name, e.venue, e.category, e.date, e.price, e.seats);
    return this.get(Number(info.lastInsertRowid));
  }

  get(id: number): EventDto {
    const row = this.db.prepare('SELECT * FROM events WHERE id = ?').get(id);
    if (!row) throw notFound('Event not found');
    return toDto(row);
  }

  /** Upcoming events (date in the future), soonest first. */
  listUpcoming(): EventDto[] {
    return this.db
      .prepare('SELECT * FROM events WHERE date > ? ORDER BY date ASC')
      .all(new Date().toISOString())
      .map(toDto);
  }

  search(query: unknown): EventDto[] {
    const p = searchSchema.safeParse(query);
    if (!p.success) throw badRequest(firstIssue(p.error));
    const q = p.data;
    const where: string[] = ['date > ?'];
    const args: (string | number)[] = [new Date().toISOString()];
    const like = (col: string, v?: string) => {
      if (v) { where.push(`${col} LIKE ? COLLATE NOCASE`); args.push(`%${v}%`); }
    };
    like('name', q.name);
    like('venue', q.venue);
    if (q.category) { where.push('category = ?'); args.push(q.category.toLowerCase()); }
    if (q.from) { where.push('date >= ?'); args.push(q.from); }
    if (q.to) { where.push('date <= ?'); args.push(q.to); }
    if (q.minPrice !== undefined) { where.push('price >= ?'); args.push(q.minPrice); }
    if (q.maxPrice !== undefined) { where.push('price <= ?'); args.push(q.maxPrice); }
    return this.db
      .prepare(`SELECT * FROM events WHERE ${where.join(' AND ')} ORDER BY date ASC`)
      .all(...args)
      .map(toDto);
  }

  update(id: number, input: unknown): EventDto {
    const current = this.get(id);
    const p = updateSchema.safeParse(input);
    if (!p.success) throw badRequest(firstIssue(p.error));
    const merged = { ...current, ...p.data };
    if (merged.code !== current.code) this.assertCodeFree(merged.code, id);
    this.db
      .prepare('UPDATE events SET code=?,name=?,venue=?,category=?,date=?,price=? WHERE id=?')
      .run(merged.code, merged.name, merged.venue, merged.category, merged.date, merged.price, id);
    return this.get(id);
  }

  delete(id: number): void {
    this.get(id);
    this.db.prepare('DELETE FROM events WHERE id = ?').run(id);
  }

  /** Admin: increase the seats available for an event. */
  addSeats(id: number, input: unknown): EventDto {
    const p = z.object({ seats: z.number().int('Seats must be a whole number').min(1, 'Seats must be at least 1') }).safeParse(input);
    if (!p.success) throw badRequest(firstIssue(p.error));
    this.get(id);
    this.db.prepare('UPDATE events SET seats_available = seats_available + ? WHERE id = ?').run(p.data.seats, id);
    return this.get(id);
  }

  private assertCodeFree(code: string, exceptId?: number) {
    const hit = this.db.prepare('SELECT id FROM events WHERE code = ?').get(code) as { id: number } | undefined;
    if (hit && hit.id !== exceptId) throw conflict(`Event code "${code}" already exists`);
  }
}
