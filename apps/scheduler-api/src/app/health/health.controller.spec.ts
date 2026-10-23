import { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { createTestApp } from '../../test-utils/test-app';
import {
  HEALTHY,
  HealthController,
  HealthStatus,
  UNHEALTHY,
} from './health.controller';

const STATUS = { ok: 200, unavailable: 503 } as const;

const apps: INestApplication[] = [];

afterAll(() => Promise.all(apps.map((app) => app.close())));

async function setup() {
  const query = vi.fn<DataSource['query']>().mockResolvedValue([]);
  const { app, request } = await createTestApp({
    controllers: [HealthController],
    providers: [{ provide: DataSource, useValue: { query } }],
  });
  apps.push(app);

  return {
    query,
    check: () => request<HealthStatus>('GET', '/health'),
  };
}

describe('HealthController', () => {
  it('reports healthy while the database answers', async () => {
    const { check } = await setup();

    const response = await check();

    expect(response.status).toBe(STATUS.ok);
    expect(response.body).toEqual(HEALTHY);
  });

  it('reports unavailable when the database does not answer', async () => {
    const { check, query } = await setup();
    query.mockRejectedValue(new Error('connection refused'));

    const response = await check();

    expect(response.status).toBe(STATUS.unavailable);
    expect(response.body).toEqual(UNHEALTHY);
  });

  it('checks the database on every request', async () => {
    const { check, query } = await setup();
    query.mockRejectedValueOnce(new Error('connection refused'));

    const failing = await check();
    const recovered = await check();

    expect(failing.status).toBe(STATUS.unavailable);
    expect(recovered.status).toBe(STATUS.ok);
    expect(query).toHaveBeenCalledTimes(2);
  });
});
