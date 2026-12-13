import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { Db } from './db';
import { badRequest, conflict, forbidden, unauthorized } from './errors';

export interface AuthConfig {
  jwtSecret: string;
  /** Secret that, when supplied at registration, grants the admin role. */
  adminCode?: string;
}
export interface PublicUser { id: number; name: string; email: string; role: 'user' | 'admin' }
export interface TokenPayload { sub: number; role: 'user' | 'admin' }

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  email: z.string().trim().toLowerCase().email('A valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  adminCode: z.string().optional(),
});
const loginSchema = z.object({ email: z.string().trim().toLowerCase(), password: z.string() });

/** Registration, login and token handling. */
export class AuthService {
  constructor(private db: Db, private config: AuthConfig) {}

  register(input: unknown): PublicUser {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) throw badRequest(parsed.error.issues[0].message);
    const { name, email, password, adminCode } = parsed.data;

    let role: 'user' | 'admin' = 'user';
    if (adminCode !== undefined) {
      if (!this.config.adminCode || adminCode !== this.config.adminCode) throw forbidden('Invalid admin code');
      role = 'admin';
    }
    if (this.db.prepare('SELECT 1 FROM users WHERE email = ?').get(email)) {
      throw conflict('Email is already registered');
    }
    const hash = bcrypt.hashSync(password, 10);
    const info = this.db
      .prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?,?,?,?)')
      .run(name, email, hash, role);
    return { id: Number(info.lastInsertRowid), name, email, role };
  }

  login(input: unknown): { token: string; user: PublicUser } {
    const parsed = loginSchema.safeParse(input);
    if (!parsed.success) throw badRequest('Email and password are required');
    const row = this.db.prepare('SELECT * FROM users WHERE email = ?').get(parsed.data.email) as any;
    if (!row || !bcrypt.compareSync(parsed.data.password, row.password_hash)) {
      throw unauthorized('Invalid email or password');
    }
    const user: PublicUser = { id: row.id, name: row.name, email: row.email, role: row.role };
    const payload: TokenPayload = { sub: user.id, role: user.role };
    const token = jwt.sign(payload, this.config.jwtSecret, { expiresIn: '12h' });
    return { token, user };
  }

  verify(token: string): TokenPayload {
    try {
      const p = jwt.verify(token, this.config.jwtSecret) as unknown as TokenPayload;
      return { sub: p.sub, role: p.role };
    } catch {
      throw unauthorized('Invalid or expired token');
    }
  }
}
