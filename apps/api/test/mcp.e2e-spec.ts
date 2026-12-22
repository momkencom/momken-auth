import { rmSync } from 'node:fs';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from './../src/app.module.js';
import { DatabaseService } from './../src/database/database.service.js';

describe('MCP Control Plane & Gateway API (e2e)', () => {
  let app: INestApplication<App>;
  const dbPath = './.tmp/mcp-e2e.sqlite';
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousSeedPassword = process.env.ADMIN_SEED_PASSWORD;

  beforeEach(async () => {
    rmSync(dbPath, { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = dbPath;
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 33).toString('base64');
    delete process.env.ADMIN_SEED_PASSWORD;

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    // Browser-originated cookie mutations carry Origin; emulate that in E2E
    // requests while unit tests cover explicit missing-Origin rejection.
    app.use((request: Request, _response: Response, next: NextFunction) => {
      const method = request.method.toUpperCase();
      if (
        request.headers.cookie &&
        method !== 'GET' &&
        method !== 'HEAD' &&
        method !== 'OPTIONS' &&
        !request.headers.origin &&
        request.headers.host
      ) {
        request.headers.origin = 'http://' + request.headers.host;
      }
      next();
    });
    app.setGlobalPrefix('v1');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
    await app.get(DatabaseService).applySqliteMigrations();
  });

  afterEach(async () => {
    await app.close();
    rmSync(dbPath, { force: true });
    rmSync(`${dbPath}-wal`, { force: true });
    rmSync(`${dbPath}-shm`, { force: true });
    const restore = (k: string, v: string | undefined) => {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    };
    restore('NODE_ENV', previousNodeEnv);
    restore('DATABASE_URL', previousDatabaseUrl);
    restore('AUTH_ENCRYPTION_KEY', previousEncryptionKey);
    restore('ADMIN_SEED_PASSWORD', previousSeedPassword);
  });

  async function bootstrapAndLoginAdmin(): Promise<string> {
    await request(app.getHttpServer())
      .post('/v1/auth/admin/bootstrap')
      .send({ password: 'a-very-strong-admin-password', displayName: 'Admin' })
      .expect(201);

    const loginRes = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'admin@momken.com',
        password: 'a-very-strong-admin-password',
      })
      .expect(200);

    const cookies = loginRes.headers['set-cookie'] as unknown as string[];
    const sessionCookie = cookies.find((c) =>
      c.startsWith('momken_auth_session='),
    );
    if (!sessionCookie) throw new Error('Missing admin session cookie');
    return sessionCookie.split(';')[0]!;
  }

  it('manages MCP settings, tool policies, scoped tokens, gateway execution, and invocation ledger', async () => {
    // Unauthenticated admin access is rejected.
    await request(app.getHttpServer())
      .get('/v1/admin/mcp/overview')
      .expect(401);

    const adminCookie = await bootstrapAndLoginAdmin();

    // Non-admin user cannot access /v1/admin/mcp/overview
    await request(app.getHttpServer())
      .post('/v1/admin/principals')
      .set('Cookie', adminCookie)
      .send({
        email: 'member@example.com',
        password: 'member-strong-password',
        role: 'user',
        verified: true,
      })
      .expect(201);

    const memberLogin = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({
        email: 'member@example.com',
        password: 'member-strong-password',
      })
      .expect(200);
    const memberCookie = (memberLogin.headers['set-cookie'] as unknown as string[])
      .find((c) => c.startsWith('momken_auth_session='))!
      .split(';')[0]!;

    await request(app.getHttpServer())
      .get('/v1/admin/mcp/overview')
      .set('Cookie', memberCookie)
      .expect(403);

    // Admin fetches overview
    const overviewRes = await request(app.getHttpServer())
      .get('/v1/admin/mcp/overview')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(overviewRes.body.settings.enabled).toBe(true);
    expect(overviewRes.body.tools.length).toBeGreaterThanOrEqual(8);

    // Update settings
    const settingsRes = await request(app.getHttpServer())
      .patch('/v1/admin/mcp/settings')
      .set('Cookie', adminCookie)
      .send({
        enabled: true,
        allowAnonymousDiscovery: true,
        allowedOrigins: ['https://inspector.example.com'],
      })
      .expect(200);
    expect(settingsRes.body.allowAnonymousDiscovery).toBe(true);
    expect(settingsRes.body.allowedOrigins).toEqual([
      'https://inspector.example.com',
    ]);

    // Anonymous discovery works when enabled, while tool execution remains locked
    const anonManifest = await request(app.getHttpServer())
      .get('/v1/mcp/gateway/manifest')
      .expect(200);
    expect(anonManifest.body.tools.length).toBeGreaterThanOrEqual(8);

    await request(app.getHttpServer())
      .post('/v1/mcp/gateway/tools/momken_list_principals')
      .send({ arguments: {} })
      .expect(401);

    // Issue scoped token
    const tokenRes = await request(app.getHttpServer())
      .post('/v1/admin/mcp/tokens')
      .set('Cookie', adminCookie)
      .send({
        name: 'CI Inspector',
        scopes: ['mcp:read'],
        expiresInDays: 7,
      })
      .expect(201);
    const bearer = `Bearer ${tokenRes.body.token as string}`;

    // Execute allowed read tool & read resource through gateway
    const toolExec = await request(app.getHttpServer())
      .post('/v1/mcp/gateway/tools/momken_list_principals')
      .set('Authorization', bearer)
      .send({ arguments: { limit: 10 } })
      .expect(200);
    expect(toolExec.body.result.principals.length).toBe(2);

    const resourceRes = await request(app.getHttpServer())
      .get('/v1/mcp/gateway/resources')
      .query({ uri: 'momken://auth/discovery' })
      .set('Authorization', bearer)
      .expect(200);
    expect(resourceRes.body.uri).toBe('momken://auth/discovery');

    // Out-of-scope mutation fails
    await request(app.getHttpServer())
      .post('/v1/mcp/gateway/tools/momken_list_audit_events')
      .set('Authorization', bearer)
      .send({ arguments: {} })
      .expect(403);

    // Admin tool test bench succeeds and records invocation
    const benchRes = await request(app.getHttpServer())
      .post('/v1/admin/mcp/test-tool')
      .set('Cookie', adminCookie)
      .send({ toolName: 'momken_list_clients', arguments: {} })
      .expect(200);
    expect(Array.isArray(benchRes.body.result.clients)).toBe(true);

    const invRes = await request(app.getHttpServer())
      .get('/v1/admin/mcp/invocations')
      .set('Cookie', adminCookie)
      .expect(200);
    expect(invRes.body.invocations.length).toBeGreaterThanOrEqual(3);

    // Disable a tool via governance policy
    await request(app.getHttpServer())
      .patch('/v1/admin/mcp/tools/momken_list_principals')
      .set('Cookie', adminCookie)
      .send({ enabled: false })
      .expect(200);

    await request(app.getHttpServer())
      .post('/v1/mcp/gateway/tools/momken_list_principals')
      .set('Authorization', bearer)
      .send({ arguments: {} })
      .expect(403);

    // Revoke token and verify immediate rejection
    await request(app.getHttpServer())
      .post(`/v1/admin/mcp/tokens/${tokenRes.body.id as string}/revoke`)
      .set('Cookie', adminCookie)
      .expect(200);

    await request(app.getHttpServer())
      .post('/v1/mcp/gateway/tools/momken_list_clients')
      .set('Authorization', bearer)
      .send({ arguments: {} })
      .expect(401);
  });
});
