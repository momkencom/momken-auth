import {
  BadRequestException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { DatabaseService } from '../database/database.service.js';
import { SigningKeyService } from './signing-key.service.js';

const AUTH_CODE_TTL_MS = 5 * 60 * 1000;
const ACCESS_TOKEN_TTL_SECONDS = 900;
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

type ClientRow = {
  client_id: string;
  name: string;
  client_type: 'public' | 'confidential';
  client_secret_hash: string | null;
  redirect_uris_json: string;
  allowed_scopes_json: string;
  enabled: number | boolean;
};

function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function createOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

function pkceS256(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

export function publicIssuerBaseUrl(): string {
  const configured =
    process.env.APP_PUBLIC_URL ??
    (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
  if (!configured) throw new Error('APP_PUBLIC_URL is required in production');
  const parsed = new URL(configured);
  if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') {
    throw new Error('APP_PUBLIC_URL must use HTTPS in production');
  }
  return `${configured.replace(/\/$/, '')}/v1`;
}

@Injectable()
export class OAuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly signingKeys: SigningKeyService,
  ) {}

  getDiscoveryMetadata(): Record<string, unknown> {
    const issuer = publicIssuerBaseUrl();
    return {
      issuer,
      authorization_endpoint: `${issuer}/oauth/authorize`,
      token_endpoint: `${issuer}/oauth/token`,
      userinfo_endpoint: `${issuer}/oauth/userinfo`,
      jwks_uri: `${issuer}/.well-known/jwks.json`,
      revocation_endpoint: `${issuer}/oauth/revoke`,
      introspection_endpoint: `${issuer}/oauth/introspect`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['RS256'],
      scopes_supported: ['openid', 'profile', 'email', 'offline_access'],
      claims_supported: [
        'sub',
        'iss',
        'aud',
        'exp',
        'iat',
        'nonce',
        'email',
        'email_verified',
        'name',
      ],
      token_endpoint_auth_methods_supported: [
        'none',
        'client_secret_post',
        'client_secret_basic',
      ],
      code_challenge_methods_supported: ['S256'],
    };
  }

  async getAuthorizeContext(input: {
    clientId: string;
    redirectUri: string;
    scope: string;
    codeChallenge: string;
    codeChallengeMethod: 'S256';
  }): Promise<{
    clientId: string;
    clientName: string;
    clientType: 'public' | 'confidential';
    redirectUri: string;
    scopes: string[];
  }> {
    if (!/^[A-Za-z0-9_-]{43,128}$/.test(input.codeChallenge)) {
      throw new BadRequestException('Invalid PKCE codeChallenge format');
    }
    const client = await this.findEnabledClient(input.clientId);
    const redirectUris = JSON.parse(client.redirect_uris_json) as string[];
    if (!redirectUris.includes(input.redirectUri)) {
      throw new BadRequestException('Redirect URI is not allowlisted');
    }
    const requestedScopes = Array.from(
      new Set(input.scope.trim().split(/\s+/).filter(Boolean)),
    );
    const allowedScopes = new Set(
      JSON.parse(client.allowed_scopes_json) as string[],
    );
    if (
      !requestedScopes.includes('openid') ||
      requestedScopes.some((s) => !allowedScopes.has(s))
    ) {
      throw new BadRequestException('Requested scope is not allowed');
    }
    return {
      clientId: client.client_id,
      clientName: client.name,
      clientType: client.client_type,
      redirectUri: input.redirectUri,
      scopes: requestedScopes,
    };
  }

  async authorize(
    principalId: string,
    input: {
      clientId: string;
      redirectUri: string;
      scope: string;
      codeChallenge: string;
      codeChallengeMethod: 'S256';
      state?: string;
      nonce?: string;
    },
  ): Promise<{
    code: string;
    redirectUri: string;
    state?: string;
    expiresAt: Date;
  }> {
    if (!/^[A-Za-z0-9_-]{43,128}$/.test(input.codeChallenge)) {
      throw new BadRequestException('Invalid PKCE codeChallenge format');
    }

    const client = await this.findEnabledClient(input.clientId);
    const redirectUris = JSON.parse(client.redirect_uris_json) as string[];
    if (!redirectUris.includes(input.redirectUri)) {
      throw new BadRequestException('Redirect URI is not allowlisted');
    }

    const requestedScopes = Array.from(
      new Set(input.scope.trim().split(/\s+/).filter(Boolean)),
    );
    const allowedScopes = new Set(
      JSON.parse(client.allowed_scopes_json) as string[],
    );
    if (
      !requestedScopes.includes('openid') ||
      requestedScopes.some((s) => !allowedScopes.has(s))
    ) {
      throw new BadRequestException('Requested scope is not allowed');
    }

    const code = createOpaqueToken();
    const now = Date.now();
    const expiresAt = now + AUTH_CODE_TTL_MS;

    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO oauth_authorization_codes
         (id, client_id, principal_id, code_hash, redirect_uri, scope, nonce, code_challenge, code_challenge_method, expires_at, consumed_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
        [
          randomUUID(),
          client.client_id,
          principalId,
          digest(code),
          input.redirectUri,
          requestedScopes.join(' '),
          input.nonce ?? null,
          input.codeChallenge,
          input.codeChallengeMethod,
          expiresAt,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          principalId,
          'oauth.authorization_code_issued',
          'success',
          JSON.stringify({
            clientId: client.client_id,
            scope: requestedScopes.join(' '),
          }),
          now,
        ],
      );
    });

    return {
      code,
      redirectUri: input.redirectUri,
      ...(input.state !== undefined ? { state: input.state } : {}),
      expiresAt: new Date(expiresAt),
    };
  }

  async exchangeToken(input: {
    grantType: 'authorization_code' | 'refresh_token';
    clientId?: string;
    clientSecret?: string;
    code?: string;
    redirectUri?: string;
    codeVerifier?: string;
    refreshToken?: string;
  }): Promise<{
    token_type: 'Bearer';
    access_token: string;
    expires_in: number;
    refresh_token?: string;
    id_token: string;
    scope: string;
  }> {
    if (!input.clientId) {
      throw new BadRequestException('clientId is required');
    }
    const client = await this.findEnabledClient(input.clientId);
    await this.verifyClientAuthentication(client, input.clientSecret);

    if (input.grantType === 'authorization_code') {
      return this.handleAuthorizationCodeGrant(client, input);
    }
    return this.handleRefreshTokenGrant(client, input.refreshToken);
  }

  async getUserInfo(accessToken: string): Promise<{
    sub: string;
    email?: string | null;
    email_verified?: boolean;
    name?: string | null;
  }> {
    const now = Date.now();
    const rows = await this.database.query<{
      subject: string;
      display_name: string | null;
      email: string | null;
      verified_at: number | null;
      scope: string;
    }>(
      `SELECT p.subject, p.display_name, e.email, e.verified_at, f.scope
       FROM oauth_tokens t
       INNER JOIN oauth_token_families f ON f.id = t.family_id
       INNER JOIN principals p ON p.id = f.principal_id
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       WHERE t.token_hash = ?
         AND t.token_type = 'access'
         AND t.revoked_at IS NULL
         AND t.expires_at > ?
         AND f.revoked_at IS NULL
         AND p.status = 'active'
       LIMIT 1`,
      [digest(accessToken), now],
    );
    const record = rows.rows[0];
    if (!record) throw new UnauthorizedException('Invalid or expired token');

    const scopes = new Set(record.scope.split(' '));
    return {
      sub: record.subject,
      ...(scopes.has('email')
        ? {
            email: record.email,
            email_verified: record.verified_at !== null,
          }
        : {}),
      ...(scopes.has('profile') ? { name: record.display_name } : {}),
    };
  }

  async revokeToken(input: {
    token: string;
    clientId?: string;
    clientSecret?: string;
    isAdminSession?: boolean;
  }): Promise<{ revoked: true }> {
    let authenticatedClient: ClientRow | undefined;
    if (!input.isAdminSession) {
      if (!input.clientId) {
        throw new UnauthorizedException(
          'Client credentials or administrator session required',
        );
      }
      authenticatedClient = await this.findEnabledClient(input.clientId);
      await this.verifyClientAuthentication(
        authenticatedClient,
        input.clientSecret,
      );
    }

    const now = Date.now();
    const tokenHash = digest(input.token);
    await this.database.transaction(async (query) => {
      const existing = await query<{
        id: string;
        family_id: string;
        token_type: string;
        client_id: string;
      }>(
        `SELECT t.id, t.family_id, t.token_type, f.client_id
         FROM oauth_tokens t
         INNER JOIN oauth_token_families f ON f.id = t.family_id
         WHERE t.token_hash = ?
         LIMIT 1`,
        [tokenHash],
      );
      const record = existing.rows[0];
      if (
        !record ||
        (authenticatedClient && record.client_id !== authenticatedClient.client_id)
      ) {
        return;
      }

      if (record.token_type === 'refresh') {
        await query(
          'UPDATE oauth_token_families SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
          [now, record.family_id],
        );
        await query(
          'UPDATE oauth_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL',
          [now, record.family_id],
        );
      } else {
        await query(
          'UPDATE oauth_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
          [now, record.id],
        );
      }

      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, NULL, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          'oauth.token_revoked',
          'success',
          JSON.stringify({ tokenType: record.token_type }),
          now,
        ],
      );
    });

    return { revoked: true };
  }

  async introspectToken(input: {
    token: string;
    clientId?: string;
    clientSecret?: string;
    isAdminSession?: boolean;
  }): Promise<Record<string, unknown>> {
    if (!input.isAdminSession) {
      if (!input.clientId) {
        throw new UnauthorizedException(
          'Client credentials or administrator session required',
        );
      }
      const client = await this.findEnabledClient(input.clientId);
      if (client.client_type !== 'confidential') {
        throw new UnauthorizedException(
          'Confidential client authentication required for introspection',
        );
      }
      await this.verifyClientAuthentication(client, input.clientSecret);
    }

    const now = Date.now();
    const rows = await this.database.query<{
      token_type: string;
      expires_at: number;
      consumed_at: number | null;
      revoked_at: number | null;
      created_at: number;
      client_id: string;
      scope: string;
      family_revoked_at: number | null;
      subject: string;
      status: string;
    }>(
      `SELECT t.token_type, t.expires_at, t.consumed_at, t.revoked_at, t.created_at,
              f.client_id, f.scope, f.revoked_at AS family_revoked_at,
              p.subject, p.status
       FROM oauth_tokens t
       INNER JOIN oauth_token_families f ON f.id = t.family_id
       INNER JOIN principals p ON p.id = f.principal_id
       WHERE t.token_hash = ?
       LIMIT 1`,
      [digest(input.token)],
    );
    const record = rows.rows[0];
    if (
      !record ||
      record.revoked_at !== null ||
      record.family_revoked_at !== null ||
      record.consumed_at !== null ||
      record.expires_at <= now ||
      record.status !== 'active'
    ) {
      return { active: false };
    }

    return {
      active: true,
      scope: record.scope,
      client_id: record.client_id,
      sub: record.subject,
      token_type: record.token_type === 'access' ? 'Bearer' : 'refresh_token',
      exp: Math.floor(record.expires_at / 1000),
      iat: Math.floor(record.created_at / 1000),
    };
  }

  private async handleAuthorizationCodeGrant(
    client: ClientRow,
    input: { code?: string; redirectUri?: string; codeVerifier?: string },
  ) {
    if (!input.code || !input.redirectUri || !input.codeVerifier) {
      throw new BadRequestException(
        'code, redirectUri, and codeVerifier are required',
      );
    }
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(input.codeVerifier)) {
      throw new BadRequestException('Invalid PKCE codeVerifier format');
    }

    const now = Date.now();
    const codeHash = digest(input.code);
    const codeLookup = await this.database.query<{
      id: string;
      principal_id: string;
      redirect_uri: string;
      scope: string;
      nonce: string | null;
      code_challenge: string;
    }>(
      `SELECT id, principal_id, redirect_uri, scope, nonce, code_challenge
       FROM oauth_authorization_codes
       WHERE code_hash = ? AND client_id = ? AND consumed_at IS NULL AND expires_at > ?
       LIMIT 1`,
      [codeHash, client.client_id, now],
    );
    const record = codeLookup.rows[0];
    if (!record) {
      throw new UnauthorizedException('Invalid or expired authorization code');
    }
    if (record.redirect_uri !== input.redirectUri) {
      throw new UnauthorizedException('Redirect URI mismatch');
    }

    const expectedChallenge = Buffer.from(pkceS256(input.codeVerifier), 'utf8');
    const storedChallenge = Buffer.from(record.code_challenge, 'utf8');
    if (
      expectedChallenge.length !== storedChallenge.length ||
      !timingSafeEqual(expectedChallenge, storedChallenge)
    ) {
      throw new UnauthorizedException('Invalid PKCE code verifier');
    }

    const principalRows = await this.database.query<{
      subject: string;
      display_name: string | null;
      status: string;
      email: string | null;
      verified_at: number | null;
    }>(
      `SELECT p.subject, p.display_name, p.status, e.email, e.verified_at
       FROM principals p
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       WHERE p.id = ? LIMIT 1`,
      [record.principal_id],
    );
    const principal = principalRows.rows[0];
    if (!principal || principal.status !== 'active') {
      throw new UnauthorizedException('Principal is inactive');
    }

    const accessToken = createOpaqueToken();
    const scopes = new Set(record.scope.split(' '));
    const refreshToken = scopes.has('offline_access')
      ? createOpaqueToken()
      : undefined;
    const familyId = randomUUID();

    await this.database.transaction(async (query) => {
      const consumed = await query(
        'UPDATE oauth_authorization_codes SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?',
        [now, record.id, now],
      );
      if (consumed.rowCount !== 1) {
        throw new UnauthorizedException('Authorization code already used');
      }

      await query(
        'INSERT INTO oauth_token_families (id, client_id, principal_id, scope, revoked_at, created_at) VALUES (?, ?, ?, ?, NULL, ?)',
        [familyId, client.client_id, record.principal_id, record.scope, now],
      );
      await query(
        'INSERT INTO oauth_tokens (id, family_id, token_type, token_hash, expires_at, consumed_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
        [
          randomUUID(),
          familyId,
          'access',
          digest(accessToken),
          now + ACCESS_TOKEN_TTL_SECONDS * 1000,
          now,
        ],
      );
      if (refreshToken) {
        await query(
          'INSERT INTO oauth_tokens (id, family_id, token_type, token_hash, expires_at, consumed_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
          [
            randomUUID(),
            familyId,
            'refresh',
            digest(refreshToken),
            now + REFRESH_TOKEN_TTL_MS,
            now,
          ],
        );
      }
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          record.principal_id,
          'oauth.token_issued',
          'success',
          JSON.stringify({
            clientId: client.client_id,
            grantType: 'authorization_code',
          }),
          now,
        ],
      );
    });

    const idToken = await this.signIdToken({
      subject: principal.subject,
      audience: client.client_id,
      nonce: record.nonce,
      scopes,
      email: principal.email,
      emailVerified: principal.verified_at !== null,
      displayName: principal.display_name,
    });

    return {
      token_type: 'Bearer' as const,
      access_token: accessToken,
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      ...(refreshToken ? { refresh_token: refreshToken } : {}),
      id_token: idToken,
      scope: record.scope,
    };
  }

  private async handleRefreshTokenGrant(
    client: ClientRow,
    refreshToken?: string,
  ) {
    if (!refreshToken) {
      throw new BadRequestException('refreshToken is required');
    }

    const now = Date.now();
    const tokenRows = await this.database.query<{
      id: string;
      family_id: string;
      expires_at: number;
      consumed_at: number | null;
      revoked_at: number | null;
      client_id: string;
      principal_id: string;
      scope: string;
      family_revoked_at: number | null;
      subject: string;
      display_name: string | null;
      status: string;
      email: string | null;
      verified_at: number | null;
    }>(
      `SELECT t.id, t.family_id, t.expires_at, t.consumed_at, t.revoked_at,
              f.client_id, f.principal_id, f.scope, f.revoked_at AS family_revoked_at,
              p.subject, p.display_name, p.status, e.email, e.verified_at
       FROM oauth_tokens t
       INNER JOIN oauth_token_families f ON f.id = t.family_id
       INNER JOIN principals p ON p.id = f.principal_id
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       WHERE t.token_hash = ? AND t.token_type = 'refresh'
       LIMIT 1`,
      [digest(refreshToken)],
    );
    const record = tokenRows.rows[0];
    if (!record || record.client_id !== client.client_id) {
      throw new UnauthorizedException('Invalid refresh token');
    }

    if (
      record.consumed_at !== null ||
      record.revoked_at !== null ||
      record.family_revoked_at !== null
    ) {
      await this.database.transaction(async (query) => {
        await query(
          'UPDATE oauth_token_families SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
          [now, record.family_id],
        );
        await query(
          'UPDATE oauth_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL',
          [now, record.family_id],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            record.principal_id,
            'oauth.refresh_token_reuse_detected',
            'failure',
            JSON.stringify({
              clientId: client.client_id,
              familyId: record.family_id,
            }),
            now,
          ],
        );
      });
      throw new UnauthorizedException(
        'Refresh token reuse detected; token family revoked',
      );
    }

    if (record.expires_at <= now || record.status !== 'active') {
      throw new UnauthorizedException('Expired refresh token or inactive user');
    }

    const nextAccessToken = createOpaqueToken();
    const nextRefreshToken = createOpaqueToken();

    let refreshReuseDetected = false;
    let refreshTokenInvalidated = false;
    await this.database.transaction(async (query) => {
      const consumed = await query(
        'UPDATE oauth_tokens SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND revoked_at IS NULL',
        [now, record.id],
      );
      if (consumed.rowCount !== 1) {
        const currentToken = await query<{
          consumed_at: number | null;
          revoked_at: number | null;
        }>(
          'SELECT consumed_at, revoked_at FROM oauth_tokens WHERE id = ? LIMIT 1',
          [record.id],
        );
        const current = currentToken.rows[0];
        if (current && current.consumed_at !== null && current.revoked_at === null) {
          await query(
            'UPDATE oauth_token_families SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
            [now, record.family_id],
          );
          await query(
            'UPDATE oauth_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL',
            [now, record.family_id],
          );
          await query(
            'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
            [
              randomUUID(),
              record.principal_id,
              'oauth.refresh_token_reuse_detected',
              'failure',
              JSON.stringify({
                clientId: client.client_id,
                familyId: record.family_id,
              }),
              now,
            ],
          );
          refreshReuseDetected = true;
        } else {
          refreshTokenInvalidated = true;
        }
        return;
      }
      await query(
        'INSERT INTO oauth_tokens (id, family_id, token_type, token_hash, expires_at, consumed_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
        [
          randomUUID(),
          record.family_id,
          'access',
          digest(nextAccessToken),
          now + ACCESS_TOKEN_TTL_SECONDS * 1000,
          now,
        ],
      );
      await query(
        'INSERT INTO oauth_tokens (id, family_id, token_type, token_hash, expires_at, consumed_at, revoked_at, created_at) VALUES (?, ?, ?, ?, ?, NULL, NULL, ?)',
        [
          randomUUID(),
          record.family_id,
          'refresh',
          digest(nextRefreshToken),
          now + REFRESH_TOKEN_TTL_MS,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          record.principal_id,
          'oauth.token_refreshed',
          'success',
          JSON.stringify({ clientId: client.client_id }),
          now,
        ],
      );
    });

    if (refreshReuseDetected) {
      throw new UnauthorizedException(
        'Refresh token reuse detected; token family revoked',
      );
    }
    if (refreshTokenInvalidated) {
      throw new UnauthorizedException('Invalid or revoked refresh token');
    }

    const scopes = new Set(record.scope.split(' '));
    const idToken = await this.signIdToken({
      subject: record.subject,
      audience: client.client_id,
      nonce: null,
      scopes,
      email: record.email,
      emailVerified: record.verified_at !== null,
      displayName: record.display_name,
    });

    return {
      token_type: 'Bearer' as const,
      access_token: nextAccessToken,
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      refresh_token: nextRefreshToken,
      id_token: idToken,
      scope: record.scope,
    };
  }

  private async signIdToken(input: {
    subject: string;
    audience: string;
    nonce: string | null;
    scopes: Set<string>;
    email: string | null;
    emailVerified: boolean;
    displayName: string | null;
  }): Promise<string> {
    const payload: Record<string, unknown> = {
      iss: publicIssuerBaseUrl(),
      sub: input.subject,
      aud: input.audience,
      ...(input.nonce ? { nonce: input.nonce } : {}),
      ...(input.scopes.has('email')
        ? { email: input.email, email_verified: input.emailVerified }
        : {}),
      ...(input.scopes.has('profile') ? { name: input.displayName } : {}),
    };
    return this.signingKeys.signJwt(payload, ACCESS_TOKEN_TTL_SECONDS);
  }

  private async findEnabledClient(clientId: string): Promise<ClientRow> {
    const rows = await this.database.query<ClientRow>(
      'SELECT client_id, name, client_type, client_secret_hash, redirect_uris_json, allowed_scopes_json, enabled FROM application_clients WHERE client_id = ? LIMIT 1',
      [clientId],
    );
    const client = rows.rows[0];
    if (!client || !client.enabled) {
      throw new UnauthorizedException('Unknown or disabled client');
    }
    return client;
  }

  private async verifyClientAuthentication(
    client: ClientRow,
    clientSecret?: string,
  ): Promise<void> {
    if (client.client_type === 'public') return;
    if (!clientSecret || !client.client_secret_hash) {
      throw new UnauthorizedException('Client authentication failed');
    }
    const valid = await verify(client.client_secret_hash, clientSecret).catch(
      () => false,
    );
    if (!valid) {
      throw new UnauthorizedException('Client authentication failed');
    }
  }
}
