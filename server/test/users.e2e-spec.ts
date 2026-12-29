import { startApp } from './helpers';

describe('Profile, password and health', () => {
    let t: Awaited<ReturnType<typeof startApp>>;
    beforeAll(async () => { t = await startApp(); });
    afterAll(() => t.app.close());

    it('shows and changes only my own profile, without the password hash', async () => {
        const user = await t.signUp('ann');
        const me = await t.api('get', '/users/me', user).expect(200);
        expect(me.body).toMatchObject({ id: user.id, email: user.email, name: 'ann' });
        expect(me.text).not.toContain('passwordHash');

        const updated = await t.api('patch', '/users/me', user, { name: '  Ann Rao ' }).expect(200);
        expect(updated.body).toMatchObject({ name: 'Ann Rao' });
        expect(updated.text).not.toContain('passwordHash');

        await t.api('patch', '/users/me', user, { name: ' ' }).expect(400);
        await t.api('patch', '/users/me', user, { name: 'Ann', email: 'new@example.com' }).expect(400);
        await t.api('get', '/users/me').expect(401);
    });

    it('changes the password only with the current one', async () => {
        const user = await t.signUp();
        const change = (currentPassword: string, newPassword: string) =>
            t.api('post', '/users/me/password', user, { currentPassword, newPassword });
        const login = (password: string) => t.api('post', '/auth/login', null, { email: user.email, password });

        await change('wrong-password', 'brand-new-pass').expect(400);
        await change('correct-horse', 'short').expect(400);
        await login('correct-horse').expect(201);

        await change('correct-horse', 'brand-new-pass').expect(204);
        await login('correct-horse').expect(401);
        await login('brand-new-pass').expect(201);
    });

    it('answers the health check without a login', async () => {
        await t.api('get', '/health').expect(200, { status: 'ok' });
    });
});
