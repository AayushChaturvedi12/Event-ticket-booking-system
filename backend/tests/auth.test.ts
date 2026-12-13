import request from 'supertest';
import { buildTestApp } from './helpers';

describe('Auth API', () => {
  const { app } = buildTestApp();
  const user = { name: 'Asha', email: 'asha@example.com', password: 'secret123' };

  it('registers a new user without exposing the password', async () => {
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Asha', email: 'asha@example.com', role: 'user' });
    expect(res.body.user.password).toBeUndefined();
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('rejects duplicate emails', async () => {
    const res = await request(app).post('/api/auth/register').send(user);
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already/i);
  });

  it('rejects invalid registration payloads', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: 'bad', password: '1' });
    expect(res.status).toBe(400);
  });

  it('creates an admin only with the correct admin code', async () => {
    const ok = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Boss', email: 'boss@example.com', password: 'secret123', adminCode: 'let-me-in' });
    expect(ok.body.user.role).toBe('admin');
    const bad = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Eve', email: 'eve@example.com', password: 'secret123', adminCode: 'nope' });
    expect(bad.status).toBe(403);
  });

  it('logs in and returns a JWT', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: user.password });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.email).toBe(user.email);
  });

  it('rejects wrong credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: user.email, password: 'wrong-pass' });
    expect(res.status).toBe(401);
  });

  it('blocks protected routes without a token', async () => {
    const res = await request(app).get('/api/events');
    expect(res.status).toBe(401);
  });

  it('blocks protected routes with a bad token', async () => {
    const res = await request(app).get('/api/events').set('Authorization', 'Bearer garbage');
    expect(res.status).toBe(401);
  });
});
