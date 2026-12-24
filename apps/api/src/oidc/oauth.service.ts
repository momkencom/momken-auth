import {
  BadRequestException,
  ForbiddenException,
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
import { compactVerify, createLocalJWKSet } from 'jose';
import {
  getPasswordExpirationState,
  loadSecurityPolicy,
} from '../auth/security-policy.js';
import { DatabaseService } from '../database/database.service.js';
import { SigningKeyService } from './signing-key.service.js';

const AUTH_CODE_TTL_MS = 5 * 60 * 1000;
const ACCESS_TOKEN_TTL_SECONDS = 900;
const REFRESH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type ConsentPolicy = 'always' | 'remember' | 'first_party';
export type OAuthGrantType =
  | 'authorization_code'
  | 'refresh_token'
  | 'client_credentials';

type ClientRow = {
  client_id: string;
  name: string;
  client_type: 'public' | 'confidential';
  client_secret_hash: string | null;
  redirect_uris_json: string;
  post_logout_redirect_uris_json: string | null;
  allowed_scopes_json: string;
  grant_types_json: string | null;
  consent_policy: ConsentPolicy;
  enabled: number | boolean;
};

function normalizeConsentPolicy(value: string | null | undefined): ConsentPolicy {
  if (value === 'remember' || value === 'first_party') return value;
  return 'always';
}

function parseJsonArray(
  raw: string | null | undefined,
  fallback: string[] = [],
): string[] {
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return fallback;
    return parsed.filter((item): item is string => typeof item === 'string');
  } catch {
    return fallback;
  }
}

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
      end_session_endpoint: `${issuer}/oauth/logout`,
      response_types_supported: ['code'],
      grant_types_supported: [
        'authorization_code',
        'refresh_token',
        'client_credentials',
      ],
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
    prompt?: 'consent' | 'login' | 'none';
    principalId?: string;
  }): Promise<{
    clientId: string;
    clientName: string;
    clientType: 'public' | 'confidential';
    redirectUri: string;
    scopes: string[];
    consentPolicy: ConsentPolicy;
    consentRequired: boolean;
    hasExistingConsent: boolean;
    newlyRequestedScopes: string[];
  }> {
    if (!/^[A-Za-z0-9_-]{43,128}$/.test(input.codeChallenge)) {
      throw new BadRequestException('Invalid PKCE codeChallenge format');
    }
    const client = await this.findEnabledClient(input.clientId);
    const grantTypes = parseJsonArray(client.grant_types_json, [
      'authorization_code',
      'refresh_token',
    ]);
    if (!grantTypes.includes('authorization_code')) {
      throw new BadRequestException(
        'Client is not authorized for authorization_code grant',
      );
    }
    const redirectUris = parseJsonArray(client.redirect_uris_json, []);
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

    const consentPolicy = normalizeConsentPolicy(client.consent_policy);
    let grantedScopes = new Set<string>();
    let hasExistingConsent = false;

    if (input.principalId) {
      const existingConsent = await this.findActiveConsent(
        input.principalId,
        client.client_id,
      );
      if (existingConsent) {
        hasExistingConsent = true;
        grantedScopes = new Set(existingConsent.scopes);
      }
    }

    const newlyRequestedScopes = hasExistingConsent
      ? requestedScopes.filter((s) => !grantedScopes.has(s))
      : requestedScopes;

    const forcePrompt = input.prompt === 'consent';
    let consentRequired = true;
    if (!forcePrompt) {
      if (consentPolicy === 'first_party') {
        consentRequired = false;
      } else if (
        consentPolicy === 'remember' &&
        hasExistingConsent &&
        newlyRequestedScopes.length === 0
      ) {
        consentRequired = false;
      }
    }

    return {
      clientId: client.client_id,
      clientName: client.name,
      clientType: client.client_type,
      redirectUri: input.redirectUri,
      scopes: requestedScopes,
      consentPolicy,
      consentRequired,
      hasExistingConsent,
      newlyRequestedScopes,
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
      prompt?: 'consent' | 'login' | 'none';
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
    const grantTypes = parseJsonArray(client.grant_types_json, [
      'authorization_code',
      'refresh_token',
    ]);
    if (!grantTypes.includes('authorization_code')) {
      throw new BadRequestException(
        'Client is not authorized for authorization_code grant',
      );
    }
    const redirectUris = parseJsonArray(client.redirect_uris_json, []);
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

    const consentPolicy = normalizeConsentPolicy(client.consent_policy);
    const existingConsent =
      consentPolicy === 'remember'
        ? await this.findActiveConsent(principalId, client.client_id)
        : null;
    const alreadyCovered =
      input.prompt !== 'consent' &&
      (consentPolicy === 'first_party' ||
        (consentPolicy === 'remember' &&
          existingConsent !== null &&
          requestedScopes.every((scope) =>
            existingConsent.scopes.includes(scope),
          )));

    const { policy } = await loadSecurityPolicy(
      this.database.query.bind(this.database),
    );
    const now = Date.now();
    if (policy.passwordMaxAgeDays > 0) {
      const passwordCred = await this.database.query<{
        updated_at: number | string | null;
      }>(
        "SELECT updated_at FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
        [principalId],
      );
      if (
        passwordCred.rows[0] &&
        getPasswordExpirationState(
          passwordCred.rows[0].updated_at,
          policy.passwordMaxAgeDays,
          now,
        ).passwordExpired
      ) {
        throw new ForbiddenException(
          'Password expired; update your password before authorizing applications',
        );
      }
    }

    const code = createOpaqueToken();
    const expiresAt = now + AUTH_CODE_TTL_MS;

    await this.database.transaction(async (query) => {
      if (consentPolicy === 'remember') {
        const mergedScopes = Array.from(
          new Set([
            ...(existingConsent?.scopes ?? []),
            ...requestedScopes,
          ]),
        );
        await query(
          `INSERT INTO oauth_consents
           (id, principal_id, client_id, granted_scopes_json, created_at, updated_at, revoked_at)
           VALUES (?, ?, ?, ?, ?, ?, NULL)
           ON CONFLICT (principal_id, client_id) DO UPDATE SET
             granted_scopes_json = EXCLUDED.granted_scopes_json,
             updated_at = EXCLUDED.updated_at,
             revoked_at = NULL`,
          [
            randomUUID(),
            principalId,
            client.client_id,
            JSON.stringify(mergedScopes),
            now,
            now,
          ],
        );
      }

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
          alreadyCovered ? 'oauth.consent_skipped' : 'oauth.consent_granted',
          'success',
          JSON.stringify({
            clientId: client.client_id,
            consentPolicy,
            scope: requestedScopes.join(' '),
          }),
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
            consentPolicy,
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
    grantType: OAuthGrantType;
    clientId?: string;
    clientSecret?: string;
    code?: string;
    redirectUri?: string;
    codeVerifier?: string;
    refreshToken?: string;
    scope?: string;
  }): Promise<{
    token_type: 'Bearer';
    access_token: string;
    expires_in: number;
    refresh_token?: string;
    id_token?: string;
    scope: string;
  }> {
    if (!input.clientId) {
      throw new BadRequestException('clientId is required');
    }
    const client = await this.findEnabledClient(input.clientId);
    await this.verifyClientAuthentication(client, input.clientSecret);

    const grantTypes = parseJsonArray(client.grant_types_json, [
      'authorization_code',
      'refresh_token',
    ]);
    if (!grantTypes.includes(input.grantType)) {
      if (input.grantType === 'client_credentials') {
        await this.database.query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, NULL, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            'oauth.client_credentials_denied',
            'failure',
            JSON.stringify({
              clientId: client.client_id,
              reason: 'grant_type_unauthorized',
            }),
            Date.now(),
          ],
        );
      }
      throw new BadRequestException(
        `Client is not authorized for ${input.grantType} grant`,
      );
    }

    if (input.grantType === 'authorization_code') {
      return this.handleAuthorizationCodeGrant(client, input);
    }
    if (input.grantType === 'client_credentials') {
      return this.handleClientCredentialsGrant(client, input.scope);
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
      if (record) {
        if (
          authenticatedClient &&
          record.client_id !== authenticatedClient.client_id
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
        return;
      }

      const m2mExisting = await query<{
        id: string;
        client_id: string;
        jti: string;
      }>(
        'SELECT id, client_id, jti FROM oauth_m2m_tokens WHERE token_hash = ? LIMIT 1',
        [tokenHash],
      );
      const m2mRecord = m2mExisting.rows[0];
      if (
        !m2mRecord ||
        (authenticatedClient &&
          m2mRecord.client_id !== authenticatedClient.client_id)
      ) {
        return;
      }
      await query(
        'UPDATE oauth_m2m_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
        [now, m2mRecord.id],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, NULL, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          'oauth.token_revoked',
          'success',
          JSON.stringify({
            tokenType: 'm2m_access',
            clientId: m2mRecord.client_id,
            jti: m2mRecord.jti,
          }),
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
    const tokenHash = digest(input.token);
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
      [tokenHash],
    );
    const record = rows.rows[0];
    if (record) {
      if (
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

    const m2mRows = await this.database.query<{
      client_id: string;
      jti: string;
      scope: string;
      expires_at: number;
      revoked_at: number | null;
      created_at: number;
      enabled: number | boolean;
    }>(
      `SELECT m.client_id, m.jti, m.scope, m.expires_at, m.revoked_at, m.created_at, c.enabled
       FROM oauth_m2m_tokens m
       INNER JOIN application_clients c ON c.client_id = m.client_id
       WHERE m.token_hash = ?
       LIMIT 1`,
      [tokenHash],
    );
    const m2m = m2mRows.rows[0];
    if (
      !m2m ||
      !m2m.enabled ||
      m2m.revoked_at !== null ||
      m2m.expires_at <= now
    ) {
      return { active: false };
    }

    return {
      active: true,
      scope: m2m.scope,
      client_id: m2m.client_id,
      sub: m2m.client_id,
      token_type: 'Bearer',
      grant_type: 'client_credentials',
      jti: m2m.jti,
      exp: Math.floor(m2m.expires_at / 1000),
      iat: Math.floor(m2m.created_at / 1000),
    };
  }

  async resolveLogoutRequest(input: {
    idTokenHint?: string;
    clientId?: string;
    postLogoutRedirectUri?: string;
    state?: string;
  }): Promise<{
    clientId: string | null;
    clientName: string | null;
    hintSubject: string | null;
    hasVerifiedHint: boolean;
    postLogoutRedirectUri: string | null;
    redirectUrl: string | null;
  }> {
    let hintSubject: string | null = null;
    let hintClientId: string | null = null;
    let hasVerifiedHint = false;

    if (input.idTokenHint) {
      const verified = await this.verifyIdTokenHint(input.idTokenHint);
      hintSubject = verified.subject;
      hintClientId = verified.clientId;
      hasVerifiedHint = true;
    }

    if (input.clientId && hintClientId && input.clientId !== hintClientId) {
      throw new BadRequestException(
        'client_id does not match id_token_hint audience',
      );
    }

    const effectiveClientId = input.clientId ?? hintClientId;
    let clientName: string | null = null;
    let redirectUrl: string | null = null;
    let validatedPostLogoutRedirectUri: string | null = null;

    if (effectiveClientId) {
      const client = await this.findEnabledClient(effectiveClientId);
      clientName = client.name;
      if (input.postLogoutRedirectUri) {
        const allowlisted = parseJsonArray(
          client.post_logout_redirect_uris_json,
          [],
        );
        if (!allowlisted.includes(input.postLogoutRedirectUri)) {
          throw new BadRequestException(
            'post_logout_redirect_uri is not allowlisted',
          );
        }
        validatedPostLogoutRedirectUri = input.postLogoutRedirectUri;
        const target = new URL(input.postLogoutRedirectUri);
        if (input.state !== undefined && input.state.length > 0) {
          target.searchParams.set('state', input.state);
        }
        redirectUrl = target.toString();
      }
    } else if (input.postLogoutRedirectUri) {
      throw new BadRequestException(
        'client_id or id_token_hint is required when post_logout_redirect_uri is provided',
      );
    }

    return {
      clientId: effectiveClientId,
      clientName,
      hintSubject,
      hasVerifiedHint,
      postLogoutRedirectUri: validatedPostLogoutRedirectUri,
      redirectUrl,
    };
  }

  async recordRpLogout(input: {
    principalId: string | null;
    clientId: string | null;
    postLogoutRedirectUri: string | null;
    hasVerifiedHint: boolean;
  }): Promise<void> {
    await this.database.query(
      'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [
        randomUUID(),
        input.principalId,
        'oauth.rp_logout',
        'success',
        JSON.stringify({
          clientId: input.clientId,
          hasRedirect: Boolean(input.postLogoutRedirectUri),
          hasVerifiedHint: input.hasVerifiedHint,
        }),
        Date.now(),
      ],
    );
  }

  async getPrincipalSubject(principalId: string): Promise<string | null> {
    const rows = await this.database.query<{ subject: string }>(
      'SELECT subject FROM principals WHERE id = ? LIMIT 1',
      [principalId],
    );
    return rows.rows[0]?.subject ?? null;
  }

  private async verifyIdTokenHint(idTokenHint: string): Promise<{
    subject: string;
    clientId: string | null;
  }> {
    let jwks: { keys: import('jose').JWK[] };
    try {
      jwks = await this.signingKeys.getJwks();
    } catch {
      throw new BadRequestException('Unable to verify id_token_hint');
    }

    try {
      const { payload } = await compactVerify(
        idTokenHint,
        createLocalJWKSet(jwks),
      );
      const parsed = JSON.parse(new TextDecoder().decode(payload)) as {
        iss?: unknown;
        sub?: unknown;
        aud?: unknown;
      };
      if (
        parsed.iss !== publicIssuerBaseUrl() ||
        typeof parsed.sub !== 'string' ||
        parsed.sub.length === 0
      ) {
        throw new BadRequestException('Invalid id_token_hint claims');
      }
      const clientId =
        typeof parsed.aud === 'string'
          ? parsed.aud
          : Array.isArray(parsed.aud) && typeof parsed.aud[0] === 'string'
            ? parsed.aud[0]
            : null;
      return { subject: parsed.sub, clientId };
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadRequestException('Invalid id_token_hint');
    }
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

    if (record.expires_at <= now || record.status !== 'active') {
      throw new UnauthorizedException('Expired refresh token or inactive user');
    }

    const nextAccessToken = createOpaqueToken();
    const nextRefreshToken = createOpaqueToken();
    let refreshReuseDetected = false;
    let refreshTokenInvalidated = false;

    await this.database.transaction(async (query) => {
      if (
        record.consumed_at !== null ||
        record.revoked_at !== null ||
        record.family_revoked_at !== null
      ) {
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
        return;
      }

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

  private async handleClientCredentialsGrant(
    client: ClientRow,
    requestedScopeRaw?: string,
  ): Promise<{
    token_type: 'Bearer';
    access_token: string;
    expires_in: number;
    scope: string;
  }> {
    if (client.client_type !== 'confidential') {
      throw new UnauthorizedException(
        'client_credentials grant requires a confidential client',
      );
    }

    const allowedScopes = new Set(parseJsonArray(client.allowed_scopes_json, []));
    const requestedScopes = requestedScopeRaw?.trim()
      ? Array.from(new Set(requestedScopeRaw.trim().split(/\s+/).filter(Boolean)))
      : Array.from(allowedScopes).filter(
          (scope) => scope !== 'openid' && scope !== 'offline_access',
        );

    const hasForbiddenOidcScope = requestedScopes.some(
      (scope) => scope === 'openid' || scope === 'offline_access',
    );
    const hasDisallowedScope = requestedScopes.some(
      (scope) => !allowedScopes.has(scope),
    );
    if (
      requestedScopes.length === 0 ||
      hasForbiddenOidcScope ||
      hasDisallowedScope
    ) {
      await this.database.query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, NULL, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          'oauth.client_credentials_denied',
          'failure',
          JSON.stringify({
            clientId: client.client_id,
            requestedScope: requestedScopeRaw ?? null,
          }),
          Date.now(),
        ],
      );
      throw new BadRequestException('Requested scope is not allowed');
    }

    const scope = requestedScopes.join(' ');
    const jti = randomUUID();
    const accessToken = await this.signingKeys.signJwt(
      {
        iss: publicIssuerBaseUrl(),
        sub: client.client_id,
        aud: client.client_id,
        client_id: client.client_id,
        grant_type: 'client_credentials',
        scope,
        jti,
      },
      ACCESS_TOKEN_TTL_SECONDS,
    );

    const now = Date.now();
    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO oauth_m2m_tokens (id, client_id, jti, token_hash, scope, expires_at, revoked_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?)`,
        [
          randomUUID(),
          client.client_id,
          jti,
          digest(accessToken),
          scope,
          now + ACCESS_TOKEN_TTL_SECONDS * 1000,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, NULL, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          'oauth.client_credentials_issued',
          'success',
          JSON.stringify({
            clientId: client.client_id,
            jti,
            scope,
          }),
          now,
        ],
      );
    });

    return {
      token_type: 'Bearer',
      access_token: accessToken,
      expires_in: ACCESS_TOKEN_TTL_SECONDS,
      scope,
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

  private async findActiveConsent(
    principalId: string,
    clientId: string,
  ): Promise<{ scopes: string[] } | null> {
    const rows = await this.database.query<{ granted_scopes_json: string }>(
      'SELECT granted_scopes_json FROM oauth_consents WHERE principal_id = ? AND client_id = ? AND revoked_at IS NULL LIMIT 1',
      [principalId, clientId],
    );
    const row = rows.rows[0];
    if (!row) return null;
    try {
      const parsed = JSON.parse(row.granted_scopes_json) as unknown;
      if (!Array.isArray(parsed)) return null;
      return {
        scopes: parsed.filter((item): item is string => typeof item === 'string'),
      };
    } catch {
      return null;
    }
  }

  private async findEnabledClient(clientId: string): Promise<ClientRow> {
    const rows = await this.database.query<ClientRow>(
      'SELECT client_id, name, client_type, client_secret_hash, redirect_uris_json, post_logout_redirect_uris_json, allowed_scopes_json, grant_types_json, consent_policy, enabled FROM application_clients WHERE client_id = ? LIMIT 1',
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
