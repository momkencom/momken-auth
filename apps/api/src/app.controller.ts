import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { DatabaseService } from './database/database.service.js';
import { resolveDatabaseConfig } from './database/database.config.js';

@Controller()
export class AppController {
  constructor(private readonly database: DatabaseService) {}

  @Get()
  getRoot() {
    return {
      status: 'ok',
      service: 'momken-auth-api',
      endpoints: {
        health: '/v1/health',
        ready: '/v1/ready',
        adminBootstrap: '/v1/auth/admin/bootstrap',
        openidConfiguration: '/v1/.well-known/openid-configuration',
        jwks: '/v1/.well-known/jwks.json',
      },
    };
  }

  @Get('health')
  getHealth(): { status: 'ok'; service: 'momken-auth-api' } {
    return { status: 'ok', service: 'momken-auth-api' };
  }

  @Get('ready')
  async getReadiness(): Promise<{
    status: 'ready';
    database: 'connected';
    dialect: 'sqlite' | 'postgres';
    encryptionKeyConfigured: boolean;
  }> {
    try {
      await this.database.query('SELECT 1');
    } catch {
      throw new ServiceUnavailableException('Database connection failed');
    }

    const config = resolveDatabaseConfig(process.env);
    let encryptionKeyConfigured = false;
    const rawKey = process.env.AUTH_ENCRYPTION_KEY?.trim();
    if (rawKey) {
      encryptionKeyConfigured = Buffer.from(rawKey, 'base64').length === 32;
    }

    return {
      status: 'ready',
      database: 'connected',
      dialect: config.dialect,
      encryptionKeyConfigured,
    };
  }
}
