/** Seeds a demo admin, a demo user and a few events. Run: npm run seed */
import { createApp } from '../src/app';
import { openDatabase } from '../src/db';
import request from 'supertest';

(async () => {
  const db = openDatabase(process.env.DB_FILE ?? 'tickets.db');
  const app = createApp(db, { jwtSecret: 'seed', adminCode: 'seed-admin' });
  await request(app).post('/api/auth/register').send({ name: 'Admin', email: 'admin@demo.com', password: 'admin123', adminCode: 'seed-admin' });
  await request(app).post('/api/auth/register').send({ name: 'Demo User', email: 'user@demo.com', password: 'user1234' });
  const day = 86400000;
  const rows = [
    ['CON-100', 'Midnight Jazz Session', 'Blue Hall, Delhi', 'concert', 3, 1200, 120],
    ['CON-101', 'Indie Fest 2027', 'Open Grounds, Gurugram', 'concert', 14, 2500, 400],
    ['TEC-200', 'DevSummit India', 'Expo Centre, Noida', 'conference', 30, 4999, 250],
    ['SPT-300', 'City Derby Match', 'National Stadium', 'sports', 10, 800, 5],
    ['THR-400', 'The Last Train (play)', 'Kamani Auditorium', 'theatre', 7, 600, 60],
  ] as const;
  const adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@demo.com', password: 'admin123' })).body.token;
  for (const [code, name, venue, category, days, price, seats] of rows) {
    await request(app).post('/api/events').set('Authorization', `Bearer ${adminToken}`)
      .send({ code, name, venue, category, date: new Date(Date.now() + days * day).toISOString(), price, seats });
  }
  console.log('Seeded. Admin: admin@demo.com / admin123  User: user@demo.com / user1234');
})();
