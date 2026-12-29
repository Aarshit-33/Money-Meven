import { execSync } from 'node:child_process';
import { existsSync } from 'node:fs';

/** Builds the test database from the migrations, the same way a fresh install does. */
export default function globalSetup() {
    if (existsSync('.env')) process.loadEnvFile('.env');

    const url = process.env.TEST_DATABASE_URL;
    if (!url || !new URL(url).pathname.endsWith('_test')) {
        throw new Error('Set TEST_DATABASE_URL to a database whose name ends in _test. The tests write data to it.');
    }
    process.env.DATABASE_URL = url;
    process.env.JWT_SECRET ||= 'only-for-automated-tests-0123456789abcdef';
    process.env.AUTH_ATTEMPTS_PER_MINUTE = '1000';
    execSync('npx prisma migrate deploy', { stdio: 'pipe', env: process.env });
}
