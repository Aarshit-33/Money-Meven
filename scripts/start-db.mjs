// Starts the local database if it is not already running. Used by "npm run dev".
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { connect } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const server = join(dirname(fileURLToPath(import.meta.url)), '..', 'server');
const envFile = join(server, '.env');
const pgCtl = join(server, 'postgres', 'pgsql', 'bin', 'pg_ctl.exe');

function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

function isRunning(host, port) {
  return new Promise((resolve) => {
    const socket = connect({ host, port, timeout: 2000 });
    const finish = (result) => {
      socket.destroy();
      resolve(result);
    };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.once('timeout', () => finish(false));
  });
}

if (!existsSync(envFile)) stop('server/.env is missing. Copy server/.env.example to server/.env and fill it in.');
process.loadEnvFile(envFile);
if (!process.env.DATABASE_URL) stop('DATABASE_URL is not set in server/.env.');

const { hostname, port: urlPort } = new URL(process.env.DATABASE_URL);
const port = Number(urlPort || 5432);

if (await isRunning(hostname, port)) {
  console.log(`Database is already running on ${hostname}:${port}.`);
} else if (hostname === 'localhost' && existsSync(pgCtl)) {
  console.log(`Starting the database on port ${port} ...`);
  const data = join(server, 'postgres', 'data');
  const log = join(server, 'postgres', 'logfile');
  // "ignore" lets the database keep running after this script ends.
  const { status } = spawnSync(pgCtl, ['-D', data, '-l', log, '-o', `-p ${port}`, '-w', 'start'], { stdio: 'ignore', windowsHide: true });
  if (status !== 0) stop('The database did not start. See server/postgres/logfile for the reason.');
  console.log('Database started.');
} else {
  stop(`No database is running on ${hostname}:${port}. Start one first, for example with: docker compose up -d postgres`);
}
