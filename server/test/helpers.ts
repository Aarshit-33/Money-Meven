import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

export interface TestUser {
    id: string;
    email: string;
    token: string;
}

type Method = 'get' | 'post' | 'patch' | 'delete';

export async function startApp() {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app: INestApplication<App> = moduleRef.createNestApplication();
    configureApp(app);
    await app.listen(0);

    const api = (method: Method, path: string, user?: TestUser | null, body?: object) => {
        const req = request(app.getHttpServer())[method](`/api${path}`);
        if (user) void req.set('Authorization', `Bearer ${user.token}`);
        return body ? req.send(body) : req;
    };

    /** Every test makes its own users, so tests never affect each other. */
    const signUp = async (name = 'user'): Promise<TestUser> => {
        const username = `${name}_${randomUUID().slice(0, 8)}`;
        const email = `${username}@example.com`;
        const res = await api('post', '/auth/signup', null, { email, username, name, password: 'correct-horse' }).expect(201);
        const body = res.body as { access_token: string; user: { id: string } };
        return { id: body.user.id, email, token: body.access_token };
    };

    return { app, api, signUp };
}
