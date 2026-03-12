import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();

const { Pool } = pg;

const DATABASE_URL = process.env.DATABASE_URL;
let pool = null;

if (DATABASE_URL) {
  pool = new Pool({
    connectionString: DATABASE_URL,
    max: Number(process.env.DB_MAX_POOL_SIZE || 30),
    idleTimeoutMillis: Number(process.env.DB_IDLE_TIMEOUT_MS || 10000),
    connectionTimeoutMillis: Number(process.env.DB_CONNECTION_TIMEOUT_MS || 5000),
    ssl: { rejectUnauthorized: false }
  });

  pool.on('error', (err) => {
    console.error('Unexpected PostgreSQL pool error:', err);
  });
} else {
  console.error('DATABASE_URL is not set. API will start but DB operations will fail with 503/500.');
}

export { pool };

export async function query(text, params) {
  if (!pool) {
    const err = new Error('Database is not configured. Missing DATABASE_URL.');
    err.code = 'DB_NOT_CONFIGURED';
    throw err;
  }

  return pool.query(text, params);
}
