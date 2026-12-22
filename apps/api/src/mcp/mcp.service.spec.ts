import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { rmSync } from 'node:fs';
import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { AdminService } from '../admin/admin.service.js';
import { DatabaseService } from '../database/database.service.js';
import { OAuthService } from '../oidc/oauth.service.js';
import { SigningKeyService } from '../oidc/signing-key.service.js';
import { McpService } from './mcp.service.js';

describe('McpService (governance, tokens & gateway)', () => {
  let database: DatabaseService;
  let admin: AdminService;
  let signingKeys: SigningKeyService;
  let oauth: OAuthService;
  let mcp: McpService;
  let oldNodeEnv: string | undefined;
  let oldDatabaseUrl: string | undefined;
  let oldEncryptionKey: string | undefined;
  const dbPath = './.tmp/mcp-service-test.sqlite';

  beforeEach(async () => {
    oldNodeEnv = process.env.NODE_ENV;
    oldDatabaseUrl = process.env.DATABASE_URL;
    oldEncryptionKey = process.env.AUTH_ENCRYPTION_KEY;
    process.env.NODE_ENV = 'test';
    process.env.DATABASE_URL = dbPath;
    process.env.AUTH_ENCRYPTION_KEY = Buffer.alloc(32, 17).toString('base64');
    rmSync(dbPath, { force: true });

    database = new DatabaseService();
    await database.onModuleInit();
    await database.applySqliteMigrations();
    signingKeys = new SigningKeyService(database);
    oauth = new OAuthService(database, signingKeys);
    admin = new AdminService(database, signingKeys);
    mcp = new McpService(database, admin, oauth, signingKeys);

    const now = Date.now();
    await database.query(
      "INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'admin', 'active', ?, ?)",
      ['admin-1', 'sub-admin-1', 'Admin One', now, now],
    );
    await database.query(
      'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ['email-admin-1', 'admin-1', 'admin@example.com', 'admin@example.com', now, now],
    );
    await database.query(
      "INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, 'user', 'active', ?, ?)",
      ['user-1', 'sub-user-1', 'User One', now, now],
    );
    await database.query(
      'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
      ['email-user-1', 'user-1', 'user@example.com', 'user@example.com', now, now],
    );
  });

  afterEach(async () => {
    await database.onModuleDestroy();
    rmSync('./.tmp', { recursive: true, force: true });
    if (oldNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = oldNodeEnv;
    if (oldDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = oldDatabaseUrl;
    if (oldEncryptionKey === undefined) delete process.env.AUTH_ENCRYPTION_KEY;
    else process.env.AUTH_ENCRYPTION_KEY = oldEncryptionKey;
  });

  it('validates and persists allowed browser origins while blocking wildcards and insecure remote URLs', async () => {
    const saved = await mcp.updateSettings('admin-1', {
      enabled: true,
      allowAnonymousDiscovery: true,
      allowedOrigins: ['https://inspector.example.com/', 'http://localhost:5173'],
    });
    expect(saved.allowedOrigins).toEqual([
      'https://inspector.example.com',
      'http://localhost:5173',
    ]);
    expect(saved.allowAnonymousDiscovery).toBe(true);

    await expect(
      mcp.updateSettings('admin-1', { allowedOrigins: ['*'] }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      mcp.updateSettings('admin-1', {
        allowedOrigins: ['http://remote.example.com'],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('enforces tool governance rules and blocks downgrading mutating tools to mcp:read', async () => {
    const updated = await mcp.updateToolPolicy(
      'admin-1',
      'momken_list_principals',
      { enabled: false, requiredScope: 'mcp:audit' },
    );
    expect(updated.enabled).toBe(false);
    expect(updated.requiredScope).toBe('mcp:audit');

    await expect(
      mcp.updateToolPolicy('admin-1', 'momken_update_principal_status', {
        requiredScope: 'mcp:read',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('issues hashed MCP tokens, blocks mutating scopes for non-admins, and enforces revocation', async () => {
    await expect(
      mcp.createToken('admin-1', {
        name: 'Bad User Token',
        principalId: 'user-1',
        scopes: ['mcp:principals'],
      }),
    ).rejects.toThrow(BadRequestException);

    const issued = await mcp.createToken('admin-1', {
      name: 'Claude Admin Token',
      principalId: 'admin-1',
      scopes: ['mcp:read', 'mcp:clients'],
      expiresInDays: 30,
    });
    expect(issued.token.startsWith('mmcp_')).toBe(true);

    // Raw token must never be stored in plaintext in the database.
    const dbRows = await database.query<{
      token_prefix: string;
      token_hash: string;
    }>('SELECT token_prefix, token_hash FROM mcp_access_tokens WHERE id = ?', [
      issued.id,
    ]);
    expect(dbRows.rows[0]?.token_prefix).toBe(issued.token.slice(0, 12));
    expect(dbRows.rows[0]?.token_hash).not.toBe(issued.token);
    expect(dbRows.rows[0]?.token_hash).toHaveLength(64);

    const identity = await mcp.authenticateGatewayBearer(
      `Bearer ${issued.token}`,
    );
    expect(identity?.principalId).toBe('admin-1');
    expect(identity?.scopes).toEqual(['mcp:read', 'mcp:clients']);

    await mcp.revokeToken('admin-1', issued.id);
    await expect(
      mcp.authenticateGatewayBearer(`Bearer ${issued.token}`),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('executes scoped tools, strips confidential secrets from client registration, and rejects disabled gateway/tools', async () => {
    const readOnlyToken = await mcp.createToken('admin-1', {
      name: 'Read Only Agent',
      principalId: 'admin-1',
      scopes: ['mcp:read'],
    });

    const readIdentity = await mcp.authenticateGatewayBearer(
      `Bearer ${readOnlyToken.token}`,
    );
    expect(readIdentity).not.toBeNull();

    const listResult = await mcp.executeGatewayTool(
      readIdentity!,
      'momken_list_principals',
      { limit: 10 },
    );
    expect(Array.isArray(listResult.principals)).toBe(true);

    await expect(
      mcp.executeGatewayTool(readIdentity!, 'momken_update_principal_status', {
        principalId: 'user-1',
        status: 'suspended',
      }),
    ).rejects.toThrow(ForbiddenException);

    const clientToken = await mcp.createToken('admin-1', {
      name: 'Client Provisioner',
      principalId: 'admin-1',
      scopes: ['mcp:clients'],
    });
    const clientIdentity = await mcp.authenticateGatewayBearer(
      `Bearer ${clientToken.token}`,
    );
    const createdClient = await mcp.executeGatewayTool(
      clientIdentity!,
      'momken_register_client',
      {
        name: 'MCP Test App',
        clientType: 'confidential',
        redirectUris: ['https://app.example.com/cb'],
      },
    );
    expect(createdClient.secretIssued).toBe(true);
    expect(createdClient).not.toHaveProperty('clientSecret');

    const invocations = await mcp.listInvocations(20);
    expect(invocations.length).toBeGreaterThanOrEqual(3);
    expect(invocations.some((i) => i.outcome === 'denied')).toBe(true);

    await mcp.updateSettings('admin-1', { enabled: false });
    await expect(
      mcp.authenticateGatewayBearer(`Bearer ${readOnlyToken.token}`),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
