import { createHash } from 'node:crypto';
import { createLocalJWKSet, jwtVerify } from 'jose';
import { Test, TestingModule } from '@nestjs/testing';
import { ValidationPipe } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { rmSync } from 'node:fs';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { AppModule } from './../src/app.module.js';
import { DatabaseService } from './../src/database/database.service.js';
import { AUTH_MAILER } from './../src/auth/auth.tokens.js';
import type { OutgoingEmail } from './../src/auth/email.service.js';
import { generateTotp } from './../src/auth/totp.js';

class FakeMailer {
  readonly messages: OutgoingEmail[] = [];
  async send(message: OutgoingEmail): Promise<void> {
    this.messages.push(message);
  }
}

describe('Authentication API (e2e)', () => {
  let app: INestApplication<App>;
  let mailer: FakeMailer;
  const previousNodeEnv = process.env.NODE_ENV;
  const previousDatabaseUrl = process.env.DATABASE_URL;
  const previousEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
  const previousSeedPassword = process.env.ADMIN_SEED_PASSWORD;
  const previousWebAuthnRpId = process.env.WEBAUTHN_RP_ID;
  const previousWebAuthnOrigin = process.env.WEBAUTHN_ORIGIN;

  beforeEach(async () => {
    rmSync('./.tmp/auth-api-e2e.sqlite', { force: true });
    rmSync('./.tmp/auth-api-e2e.sqlite-wal', { force: true });
    rmSync('./.tmp/auth-api-e2e.sqlite-shm', { force: true });
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = './.tmp/auth-api-e2e.sqlite';
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 13).toString('base64');
    delete process.env.ADMIN_SEED_PASSWORD;
    process.env.WEBAUTHN_RP_ID = 'localhost';
    process.env.WEBAUTHN_ORIGIN = 'http://localhost:3000';
    mailer = new FakeMailer();

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AUTH_MAILER)
      .useValue(mailer)
      .compile();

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
        request.headers.origin = `http://${request.headers.host}`;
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
    const database = app.get(DatabaseService);
    await database.applySqliteMigrations();
  });

  afterEach(async () => {
    await app.close();
    rmSync('./.tmp', { recursive: true, force: true });
    if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousNodeEnv;
    if (previousDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDatabaseUrl;
    if (previousEncryptionKey === undefined)
      delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = previousEncryptionKey;
    if (previousSeedPassword === undefined)
      delete process.env.ADMIN_SEED_PASSWORD;
    else process.env.ADMIN_SEED_PASSWORD = previousSeedPassword;
    if (previousWebAuthnRpId === undefined) delete process.env.WEBAUTHN_RP_ID;
    else process.env.WEBAUTHN_RP_ID = previousWebAuthnRpId;
    if (previousWebAuthnOrigin === undefined)
      delete process.env.WEBAUTHN_ORIGIN;
    else process.env.WEBAUTHN_ORIGIN = previousWebAuthnOrigin;