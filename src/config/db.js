const mysql = require('mysql2/promise');
const env = require('./env');

// One shared connection pool for the whole API.
// All queries use placeholders (?) so values are escaped (SEC-3).
const pool = mysql.createPool({
  ...env.db,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
});

module.exports = pool;
