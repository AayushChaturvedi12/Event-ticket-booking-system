import { createApp } from './app';
import { openDatabase } from './db';

const port = Number(process.env.PORT ?? 4000);
const db = openDatabase(process.env.DB_FILE ?? 'tickets.db');
const app = createApp(db, {
  jwtSecret: process.env.JWT_SECRET ?? 'dev-only-secret-change-me',
  adminCode: process.env.ADMIN_CODE ?? 'admin123',
});
app.listen(port, () => console.log(`API listening on http://localhost:${port}`));
