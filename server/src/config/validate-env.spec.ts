import { validateEnv } from './validate-env';

const good = { DATABASE_URL: 'postgresql://localhost/db', JWT_SECRET: 'x'.repeat(32) };

describe('validateEnv', () => {
    it('accepts complete settings', () => {
        expect(validateEnv(good)).toEqual(good);
    });

    it.each([
        ['no secret', { ...good, JWT_SECRET: undefined }, 'JWT_SECRET'],
        ['the old default secret', { ...good, JWT_SECRET: 'secretKey' }, 'JWT_SECRET'],
        ['no database', { ...good, DATABASE_URL: '' }, 'DATABASE_URL'],
    ])('refuses to start with %s', (_, env, message) => {
        expect(() => validateEnv(env)).toThrow(message);
    });
});
