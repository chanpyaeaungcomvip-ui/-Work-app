const { Pool } = require('pg');
require('dotenv').config();

const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    })
  : new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 5432,
      database: process.env.DB_NAME || 'taskshop',
      user: process.env.DB_USER || 'postgres',
      password: String(process.env.DB_PASSWORD ?? ''),
    });

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err);
});

function query(text, params) {
  if (typeof text !== 'string') {
    return Promise.reject(new Error('Invalid query'));
  }
  if (params != null && !Array.isArray(params)) {
    return Promise.reject(new Error('Query parameters must be an array'));
  }
  return pool.query(text, params);
}

module.exports = {
  query,
  pool,
};
