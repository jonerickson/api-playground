import { drizzle } from 'drizzle-orm/bun-sqlite';
import { migrate } from 'drizzle-orm/bun-sqlite/migrator';

export const db = drizzle(process.env.DATABASE_PATH ?? 'database.sqlite');

db.run('PRAGMA journal_mode = WAL');
db.run('PRAGMA synchronous = NORMAL');
db.run('PRAGMA busy_timeout = 5000');
migrate(db, { migrationsFolder: 'drizzle' });
