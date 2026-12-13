import os from 'os';
import path from 'path';
import fs from 'fs';
import request from 'supertest';
import { createApp } from '../src/app';
import { openDatabase } from '../src/db';

/** Builds an app backed by a throwaway on-disk SQLite file. */
export function buildTestApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tickets-'));
  const db = openDatabase(path.join(dir, 'test.db'));
  const app = createApp(db, { jwtSecret: 'test-secret', adminCode: 'let-me-in' });
  return { app, db };
}

export async function registerAndLogin(
  app: ReturnType<typeof createApp>,
  email: string,
  admin = false,
) {
  await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test', email, password: 'password123', ...(admin ? { adminCode: 'let-me-in' } : {}) });
  const res = await request(app).post('/api/auth/login').send({ email, password: 'password123' });
  return res.body.token as string;
}

export const futureDate = (days = 7) => new Date(Date.now() + days * 86400000).toISOString();
export const pastDate = (days = 1) => new Date(Date.now() - days * 86400000).toISOString();

export const sampleEvent = (over: Record<string, unknown> = {}) => ({
  code: 'EVT-001',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  date: futureDate(),
  price: 50,
  seats: 10,
  ...over,
});
