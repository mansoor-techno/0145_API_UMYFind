const { Pool, types } = require('pg');
const env = require('./env');
const { toLocalDateTime } = require('../utils/dates');

// Dates reach the app as plain text: DATE as "2026-12-29" and
// TIMESTAMPTZ as "2026-12-29 14:30:00" in campus time (WIB).
types.setTypeParser(types.builtins.DATE, (value) => value);
const parseTimestamp = types.getTypeParser(types.builtins.TIMESTAMPTZ);
types.setTypeParser(types.builtins.TIMESTAMPTZ, (value) => toLocalDateTime(parseTimestamp(value)));

// One shared connection pool for the whole API.
// All queries use placeholders ($1, $2, ...) so values are never part of the SQL text (SEC-3).
const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 10,
  idleTimeoutMillis: 30_000,
  // Neon pauses an unused database; the first query wakes it up, which takes a moment.
  connectionTimeoutMillis: 15_000,
});

// Neon closes idle connections. Without this handler that would stop the server.
pool.on('error', (err) => console.error('Idle database connection closed:', err.message));

module.exports = pool;
