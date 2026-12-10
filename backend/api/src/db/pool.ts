import { Pool } from 'pg';
import fs from 'fs';
import path from 'path';
import { env } from '../config/env';

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
});

/**
 * Versioned SQL migration runner backed by public.schema_migrations.
 * Safely bootstraps already-initialized databases that predate schema_migrations.
 */
export async function migrate(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);

    const appliedRes = await client.query<{ version: string }>(
      `SELECT version FROM schema_migrations`,
    );
    const applied = new Set(appliedRes.rows.map((r) => r.version));

    // Bootstrap existing unversioned DBs so 001_init.sql is not re-executed over live tables
    if (!applied.has('001_init.sql')) {
      const usersCheck = await client.query<{ exists: boolean }>(
        `SELECT EXISTS (
          SELECT FROM pg_tables
          WHERE schemaname = 'public' AND tablename = 'users'
        ) AS "exists"`,
      );
      if (usersCheck.rows[0].exists) {
        await client.query(
          `INSERT INTO schema_migrations (version) VALUES ('001_init.sql') ON CONFLICT DO NOTHING`,
        );
        applied.add('001_init.sql');
      }
    }

    const migrationsDir = path.join(__dirname, 'migrations');
    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    for (const file of files) {
      if (applied.has(file)) continue;
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query(`INSERT INTO schema_migrations (version) VALUES ($1)`, [file]);
        await client.query('COMMIT');
        console.log(`✅ Migration ${file} applied.`);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    client.release();
  }
}
