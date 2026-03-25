import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';

type CategoryRow = { id: string; slug: string; name: string };

describe('Expense API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'e2e-test-jwt-secret-min-32-chars!!';
    process.env.DATABASE_URL =
      process.env.DATABASE_URL ?? 'postgres://postgres:postgres@127.0.0.1:5432/expense_api_test';
    process.env.NODE_ENV = 'test';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('health', () => {
    return request(app.getHttpServer()).get('/health').expect(200).expect({ status: 'ok' });
  });

  it('register → categories → expense → list → total', async () => {
    const email = `user-${Date.now()}@example.com`;
    const password = 'password123';

    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email, password })
      .expect(201);

    const regBody = reg.body as {
      access_token: string;
      refresh_token: string;
      user: { email: string };
    };
    expect(regBody.access_token).toBeDefined();
    expect(regBody.refresh_token).toBeDefined();
    expect(regBody.user.email).toBe(email);

    const refresh1 = await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refresh_token: regBody.refresh_token })
      .expect(200);

    const refreshBody = refresh1.body as {
      access_token: string;
      refresh_token: string;
    };
    expect(refreshBody.access_token).toBeDefined();
    expect(refreshBody.refresh_token).toBeDefined();
    expect(refreshBody.refresh_token).not.toBe(regBody.refresh_token);

    await request(app.getHttpServer())
      .post('/auth/refresh')
      .send({ refresh_token: regBody.refresh_token })
      .expect(401);

    const token = refreshBody.access_token;

    const catsRes = await request(app.getHttpServer())
      .get('/categories')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const cats = catsRes.body as CategoryRow[];
    const food = cats.find((c) => c.slug === 'food');
    expect(food).toBeDefined();

    await request(app.getHttpServer())
      .post('/expenses')
      .set('Authorization', `Bearer ${token}`)
      .send({
        amount: 12.5,
        categoryId: food!.id,
        date: '2025-03-01',
        note: 'lunch',
      })
      .expect(201);

    const listRes = await request(app.getHttpServer())
      .get('/expenses')
      .query({ from: '2025-03-01', to: '2025-03-31', categoryId: food!.id })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const list = listRes.body as { amount: string }[];
    expect(list).toHaveLength(1);
    expect(Number(list[0].amount)).toBe(12.5);

    const totalRes = await request(app.getHttpServer())
      .get('/expenses/summary/total')
      .query({ from: '2025-03-01', to: '2025-03-31' })
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const totalBody = totalRes.body as { total: number };
    expect(totalBody.total).toBe(12.5);
  });
});
