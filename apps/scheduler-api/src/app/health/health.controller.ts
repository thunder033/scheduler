import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DataSource } from 'typeorm';

const HEALTH_ROUTE = 'health';
const DATABASE_PING = 'SELECT 1';

export interface HealthStatus {
  status: 'ok' | 'error';
  database: 'up' | 'down';
}

export const HEALTHY: HealthStatus = { status: 'ok', database: 'up' };
export const UNHEALTHY: HealthStatus = { status: 'error', database: 'down' };

@Controller(HEALTH_ROUTE)
export class HealthController {
  constructor(private readonly dataSource: DataSource) {}

  /** 200 while the API can reach its database, 503 otherwise. */
  @Get()
  async check(): Promise<HealthStatus> {
    try {
      await this.dataSource.query(DATABASE_PING);
    } catch {
      throw new ServiceUnavailableException(UNHEALTHY);
    }
    return HEALTHY;
  }
}
