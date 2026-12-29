import { JwtService } from '@nestjs/jwt';
import { startApp } from './helpers';

describe('Sign-up and login', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    beforeAll(async () => { t = await startApp(); });
    afterAll(() => t.app.close());

    const account = (tag: string) => ({
        email: `${tag}_${Date.now()}@example.com`,
        username: `${tag}_${Date.now()}`,
        password: 'correct-horse',
        name: tag,
    });

    it('logs a new user in and never returns the password hash', async () => {
        const data = account('new');
        const signup = await t.api('post', '/auth/signup', null, data).expect(201);
        const login = await t.api('post', '/auth/login', null, data).expect(201);

        for (const res of [signup, login]) {
            const body = res.body as { access_token: string; user: object };
            expect(body.user).toMatchObject({ email: data.email, username: data.username });
            expect(JSON.stringify(body)).not.toMatch(/passwordHash|\$2[aby]\$/);
            const me = { id: '', email: '', token: body.access_token };
            await t.api('get', '/wallets', me).expect(200, []);
        }
    });

    it('treats upper and lower case emails as the same account', async () => {
        const data = account('Case');
        await t.api('post', '/auth/signup', null, data).expect(201);
        await t.api('post', '/auth/signup', null, { ...data, email: data.email.toUpperCase(), username: `${data.username}b` }).expect(409);
        await t.api('post', '/auth/login', null, { ...data, email: data.email.toUpperCase() }).expect(201);
    });

    it('creates one account when the same sign-up arrives three times at once', async () => {
        const data = account('race');
        const results = await Promise.all([1, 2, 3].map(() => t.api('post', '/auth/signup', null, data)));
        expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    });

    it.each([
        ['an invalid email', { email: 'nope' }],
        ['an empty password', { password: '' }],
        ['a short password', { password: 'short' }],
        ['a missing password', { password: undefined }],
        ['an unknown field', { role: 'ADMIN' }],
    ])('rejects %s', async (_, change) => {
        await t.api('post', '/auth/signup', null, { ...account('bad'), ...change }).expect(400);
    });

    it('rejects wrong and malformed logins', async () => {
        const user = await t.signUp();
        await t.api('post', '/auth/login', null, { email: user.email, password: 'wrong-password' }).expect(401);
        await t.api('post', '/auth/login', null, { email: { not: 'x' }, password: 'wrong-password' }).expect(401);
        await t.api('get', '/wallets').expect(401);
    });

    it('blocks an address after too many attempts in a minute', async () => {
        const before = process.env.AUTH_ATTEMPTS_PER_MINUTE;
        process.env.AUTH_ATTEMPTS_PER_MINUTE = '3';
        const strict = await startApp();
        try {
            const statuses: number[] = [];
            for (let i = 0; i < 4; i++) {
                const res = await strict.api('post', '/auth/login', null, { email: 'a@example.com', password: 'wrong' });
                statuses.push(res.status);
            }
            expect(statuses).toEqual([401, 401, 401, 429]);
        } finally {
            process.env.AUTH_ATTEMPTS_PER_MINUTE = before;
            await strict.app.close();
        }
    });

    it('rejects a token signed with the old public default secret', async () => {
        const user = await t.signUp();
        const token = new JwtService({ secret: 'secretKey' }).sign({ sub: user.id, email: user.email });
        await t.api('get', '/wallets', { ...user, token }).expect(401);
    });
});
