// Saves a full copy of the database to backups/ with pg_dump (SAFE-4).
//   npm run db:backup
// Restore: psql "<DATABASE_URL>" -f backups/<file>.sql
// The file holds personal data, so backups/ is listed in .gitignore.
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const env = require('../src/config/env');
const { toLocalDateTime } = require('../src/utils/dates');

// pg_dump comes with PostgreSQL. On Windows it is usually not on the PATH.
function findPgDump() {
  if (process.env.PG_DUMP) return process.env.PG_DUMP;
  const root = 'C:/Program Files/PostgreSQL';
  if (process.platform === 'win32' && fs.existsSync(root)) {
    const versions = fs.readdirSync(root).filter((v) => Number(v)).sort((a, b) => b - a);
    const found = versions.map((v) => `${root}/${v}/bin/pg_dump.exe`).find((file) => fs.existsSync(file));
    if (found) return found;
  }
  return 'pg_dump';
}

const url = new URL(env.databaseUrl);
const dir = path.join(__dirname, '..', 'backups');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, `umyfind_${toLocalDateTime(new Date()).replace(/[: ]/g, '-')}.sql`);

// The connection goes through environment variables, so the password never shows in the process list.
const result = spawnSync(findPgDump(), ['--no-owner', '--no-privileges', '--file', file], {
  stdio: 'inherit',
  env: {
    ...process.env,
    PGHOST: url.hostname.replace('-pooler.', '.'), // pg_dump needs Neon's direct address
    PGPORT: url.port || '5432',
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1),
    PGSSLMODE: url.searchParams.get('sslmode') || 'prefer',
  },
});

if (result.error || result.status !== 0) {
  console.error('Backup failed.', result.error ? result.error.message : '');
  console.error('Install the PostgreSQL client tools or set PG_DUMP to the path of pg_dump.');
  process.exit(1);
}
console.log(`Backup saved: ${file}`);
