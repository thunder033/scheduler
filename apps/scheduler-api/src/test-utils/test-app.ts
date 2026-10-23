import { INestApplication } from '@nestjs/common';
import { ModuleMetadata } from '@nestjs/common/interfaces';
import { Test } from '@nestjs/testing';

/**
 * Starts a Nest application for the given module on an ephemeral port, to be
 * driven over real HTTP. The caller closes `app` when its tests are done.
 */
export async function createTestApp(metadata: ModuleMetadata) {
  const moduleRef = await Test.createTestingModule(metadata).compile();
  const app: INestApplication = moduleRef.createNestApplication();
  await app.listen(0);
  const baseUrl = await app.getUrl();

  async function request<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
  ) {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: (text ? JSON.parse(text) : undefined) as T,
    };
  }

  return { app, request };
}
