import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import {
  decryptSecret,
  encryptSecret,
  isEncryptionKeyConfigured,
} from '../auth/secret-vault.js';
import {
  enforceConcurrentSessionLimit,
  loadSecurityPolicy,
  stepUpValidUntilIso,
} from '../auth/security-policy.js';
import { DatabaseService } from '../database/database.service.js';
import {
  FEDERATION_OAUTH_CLIENT,
  isFederationProviderKey,
  SUPPORTED_FEDERATION_PROVIDERS,
  type FederationOAuthClient,
  type FederationProfile,
  type FederationProviderKey,
} from './federation.tokens.js';
import type { UpdateFederationProviderDto } from './federation.dto.js';

const STATE_TTL_MS = 10 * 60 * 1000;
const DOMAIN_REGEX =
  /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

interface FederationProviderRow {
  id: string;
  provider: string;
  enabled: boolean | number;
  client_id: string | null;
  encrypted_client_secret: string | null;
  allowed_domains_json: string;
  updated_by_principal_id: string | null;
  updated_at: number;
}

interface OAuthStateRow {
  id: string;
  state_hash: string;
  nonce_hash: string;
  provider: string;
  code_verifier: string;
  intent: string;
  principal_id: string | null;
  session_id: string | null;
  expires_at: number;
  consumed_at: number | null;
}

export interface PublicFederationProvider {
  provider: FederationProviderKey;
  enabled: boolean;
}

export interface AdminFederationProvider {
  provider: FederationProviderKey;
  enabled: boolean;
  configured: boolean;
  clientId: string;
  clientIdSource: 'database' | 'env' | 'none';
  hasSecret: boolean;
  secretSource: 'database' | 'env' | 'none';
  allowedDomains: string[];
  updatedAt: string | null;
  updatedByPrincipalId: string | null;
}

export interface LinkedIdentityItem {
  id: string;
  provider: string;
  providerUserId: string;
  email: string | null;
  displayName: string | null;
  linkedAt: string;
  lastUsedAt: string | null;
}

export interface FederationDiagnosticCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface FederationProviderDiagnostics {
  provider: FederationProviderKey;
  enabled: boolean;
  configured: boolean;
  clientIdSource: 'database' | 'env' | 'none';
  secretSource: 'database' | 'env' | 'none';
  callbackUrl: string;
  authorizeEndpoint: string;
  tokenEndpoint: string;
  scopes: string[];
  pkceRequired: boolean;
  allowedDomains: string[];
  encryptionKeyConfigured: boolean;
  linkedPrincipalCount: number;
  recentLogins24h: number;
  recentDenied24h: number;
  previewAuthorizeUrl: string | null;
  previewParams: Array<{ key: string; value: string }>;
  checks: FederationDiagnosticCheck[];
}

export type FederationCallbackResult =
  | {
      ok: true;
      intent: 'login';
      provider: FederationProviderKey;
      sessionToken: string;
      expiresAt: string;
      autoLinked: boolean;
    }
  | {
      ok: true;
      intent: 'link';
      provider: FederationProviderKey;
    }
  | {
      ok: true;
      intent: 'step_up';
      provider: FederationProviderKey;
      stepUpValidUntil: string;
    };

function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function constantTimeHashMatches(
  expectedHex: string,
  actualRaw: string,
): boolean {
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  const actualBuf = Buffer.from(sha256Hex(actualRaw), 'utf8');
  return (
    expectedBuf.length === actualBuf.length &&
    timingSafeEqual(expectedBuf, actualBuf)
  );
}

function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url');
  const challenge = createHash('sha256')
    .update(verifier, 'ascii')
    .digest('base64url');
  return { verifier, challenge };
}

function parseDomainsJson(raw: string | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is string =>
        typeof item === 'string' && item.trim().length > 0,
    );
  } catch {
    return [];
  }
}

function normalizeAndValidateDomains(domains: string[]): string[] {
  const unique = new Set<string>();
  for (const raw of domains) {
    const normalized = raw.trim().toLowerCase().replace(/^@+/, '');
    if (!normalized) continue;
    if (!DOMAIN_REGEX.test(normalized)) {
      throw new BadRequestException(`Invalid email domain: ${raw}`);
    }
    unique.add(normalized);
  }
  return Array.from(unique);
}

export function resolveFederationCallbackUrl(): string {
  const raw =
    process.env.APP_URL?.trim() ||
    process.env.APP_PUBLIC_URL?.trim() ||
    'http://localhost:3000';
  return `${raw.replace(/\/+$/, '')}/auth/callback`;
}

function readEnvCredentials(provider: FederationProviderKey): {
  clientId: string | null;
  clientSecret: string | null;
} {
  if (provider === 'google') {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim() || null;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim() || null;
    return { clientId, clientSecret };
  }
  const clientId = process.env.GITHUB_CLIENT_ID?.trim() || null;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET?.trim() || null;
  return { clientId, clientSecret };
}

@Injectable()
export class FederationService {
  constructor(
    private readonly database: DatabaseService,
    @Inject(FEDERATION_OAUTH_CLIENT)
    private readonly oauthClient: FederationOAuthClient,
  ) {}

  async listPublicProviders(): Promise<{
    providers: PublicFederationProvider[];
  }> {
    const rows = await this.database.query<FederationProviderRow>(
      'SELECT * FROM federation_providers',
    );
    const byProvider = new Map(rows.rows.map((row) => [row.provider, row]));

    const providers: PublicFederationProvider[] = [];
    for (const provider of SUPPORTED_FEDERATION_PROVIDERS) {
      const row = byProvider.get(provider);
      const resolved = this.resolveEffectiveConfig(provider, row);
      if (resolved.enabled && resolved.configured) {
        providers.push({ provider, enabled: true });
      }
    }
    return { providers };
  }

  async listAdminProviders(): Promise<{
    callbackUrl: string;
    providers: AdminFederationProvider[];
  }> {
    const rows = await this.database.query<FederationProviderRow>(
      'SELECT * FROM federation_providers',
    );
    const byProvider = new Map(rows.rows.map((row) => [row.provider, row]));

    const providers: AdminFederationProvider[] =
      SUPPORTED_FEDERATION_PROVIDERS.map((provider) =>
        this.toAdminView(provider, byProvider.get(provider)),
      );

    return {
      callbackUrl: resolveFederationCallbackUrl(),
      providers,
    };
  }

  async updateAdminProvider(
    actorPrincipalId: string,
    providerParam: string,
    dto: UpdateFederationProviderDto,
  ): Promise<AdminFederationProvider> {
    const provider = this.assertValidProvider(providerParam);
    const existingRows = await this.database.query<FederationProviderRow>(
      'SELECT * FROM federation_providers WHERE provider = ? LIMIT 1',
      [provider],
    );
    const existing = existingRows.rows[0];
    const now = Date.now();

    const nextEnabled =
      dto.enabled !== undefined ? dto.enabled : Boolean(existing?.enabled);
    const nextClientId =
      dto.clientId !== undefined
        ? dto.clientId.trim() || null
        : (existing?.client_id ?? null);

    let nextEncryptedSecret = existing?.encrypted_client_secret ?? null;
    let secretAction: 'kept' | 'updated' | 'cleared' = 'kept';
    if (dto.clearSecret) {
      nextEncryptedSecret = null;
      secretAction = 'cleared';
    } else if (
      dto.clientSecret !== undefined &&
      dto.clientSecret.trim().length > 0
    ) {
      nextEncryptedSecret = encryptSecret(dto.clientSecret.trim());
      secretAction = 'updated';
    }

    const nextDomains =
      dto.allowedDomains !== undefined
        ? normalizeAndValidateDomains(dto.allowedDomains)
        : parseDomainsJson(existing?.allowed_domains_json);

    await this.database.transaction(async (query) => {
      if (existing) {
        await query(
          `UPDATE federation_providers
           SET enabled = ?,
               client_id = ?,
               encrypted_client_secret = ?,
               allowed_domains_json = ?,
               updated_by_principal_id = ?,
               updated_at = ?
           WHERE provider = ?`,
          [
            nextEnabled,
            nextClientId,
            nextEncryptedSecret,
            JSON.stringify(nextDomains),
            actorPrincipalId,
            now,
            provider,
          ],
        );
      } else {
        await query(
          `INSERT INTO federation_providers (
             id, provider, enabled, client_id, encrypted_client_secret,
             allowed_domains_json, updated_by_principal_id, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            provider,
            nextEnabled,
            nextClientId,
            nextEncryptedSecret,
            JSON.stringify(nextDomains),
            actorPrincipalId,
            now,
            now,
          ],
        );
      }

      await query(
        `INSERT INTO audit_events (
           id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
         ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        [
          randomUUID(),
          actorPrincipalId,
          'federation.provider_updated',
          'success',
          JSON.stringify({
            provider,
            enabled: nextEnabled,
            secretAction,
            allowedDomainsCount: nextDomains.length,
          }),
          now,
        ],
      );
    });

    const updatedRows = await this.database.query<FederationProviderRow>(
      'SELECT * FROM federation_providers WHERE provider = ? LIMIT 1',
      [provider],
    );
    return this.toAdminView(provider, updatedRows.rows[0]);
  }

  async getProviderDiagnostics(
    providerParam: string,
  ): Promise<FederationProviderDiagnostics> {
    const provider = this.assertValidProvider(providerParam);
    const rows = await this.database.query<FederationProviderRow>(
      'SELECT * FROM federation_providers WHERE provider = ? LIMIT 1',
      [provider],
    );
    const row = rows.rows[0];
    const effective = this.resolveEffectiveConfig(provider, row);
    const callbackUrl = resolveFederationCallbackUrl();
    const encryptionKeyConfigured = isEncryptionKeyConfigured();
    const since24h = Date.now() - 24 * 60 * 60 * 1000;

    const [linkedRows, loginRows, deniedRows] = await Promise.all([
      this.database.query<{ total: number }>(
        'SELECT COUNT(*) AS total FROM external_identities WHERE provider = ?',
        [provider],
      ),
      this.database.query<{ total: number }>(
        "SELECT COUNT(*) AS total FROM audit_events WHERE event_type = 'federation.login' AND occurred_at >= ?",
        [since24h],
      ),
      this.database.query<{ total: number }>(
        "SELECT COUNT(*) AS total FROM audit_events WHERE event_type = 'federation.denied' AND occurred_at >= ?",
        [since24h],
      ),
    ]);

    // Filter provider counts via metadata_json in a safe portable way
    const [loginMetaRows, deniedMetaRows] = await Promise.all([
      this.database.query<{ metadata_json: string | null }>(
        "SELECT metadata_json FROM audit_events WHERE event_type = 'federation.login' AND occurred_at >= ?",
        [since24h],
      ),
      this.database.query<{ metadata_json: string | null }>(
        "SELECT metadata_json FROM audit_events WHERE event_type = 'federation.denied' AND occurred_at >= ?",
        [since24h],
      ),
    ]);
    const countForProvider = (items: Array<{ metadata_json: string | null }>) =>
      items.filter((item) => {
        if (!item.metadata_json) return false;
        try {
          const parsed = JSON.parse(item.metadata_json) as { provider?: string };
          return parsed.provider === provider;
        } catch {
          return false;
        }
      }).length;

    const recentLogins24h =
      loginMetaRows.rows.length > 0
        ? countForProvider(loginMetaRows.rows)
        : Number(loginRows.rows[0]?.total ?? 0);
    const recentDenied24h =
      deniedMetaRows.rows.length > 0
        ? countForProvider(deniedMetaRows.rows)
        : Number(deniedRows.rows[0]?.total ?? 0);

    const isGoogle = provider === 'google';
    const authorizeEndpoint = isGoogle
      ? 'https://accounts.google.com/o/oauth2/v2/auth'
      : 'https://github.com/login/oauth/authorize';
    const tokenEndpoint = isGoogle
      ? 'https://oauth2.googleapis.com/token'
      : 'https://github.com/login/oauth/access_token';
    const scopes = isGoogle
      ? ['openid', 'email', 'profile']
      : ['read:user', 'user:email'];
    const pkceRequired = isGoogle;

    const previewAuthorizeUrl = effective.clientId
      ? isGoogle
        ? this.buildGoogleAuthUrl(
            effective.clientId,
            callbackUrl,
            '<state_hex_64>',
            '<pkce_s256_challenge>',
          )
        : this.buildGitHubAuthUrl(
            effective.clientId,
            callbackUrl,
            '<state_hex_64>',
          )
      : null;

    const previewParams: Array<{ key: string; value: string }> = [];
    if (previewAuthorizeUrl) {
      const parsed = new URL(previewAuthorizeUrl);
      parsed.searchParams.forEach((value, key) => {
        previewParams.push({ key, value });
      });
    }

    const callbackHttps = callbackUrl.startsWith('https://');
    const checks: FederationDiagnosticCheck[] = [
      {
        id: 'client_id',
        label: 'Client ID configured',
        status: effective.clientId ? 'pass' : 'fail',
        detail: effective.clientId
          ? `Loaded from ${effective.clientIdSource}`
          : 'Set a Client ID in the console or environment variables.',
      },
      {
        id: 'client_secret',
        label: 'Client Secret configured',
        status: effective.clientSecret ? 'pass' : 'fail',
        detail: effective.clientSecret
          ? `Loaded from ${effective.secretSource}`
          : 'Set a Client Secret to enable authorization code exchange.',
      },
      {
        id: 'provider_enabled',
        label: 'Provider enabled for sign-in',
        status: effective.enabled ? 'pass' : 'warn',
        detail: effective.enabled
          ? 'Shown on sign-in screens and Account Portal.'
          : 'Toggle Enabled on to expose this provider to users.',
      },
      {
        id: 'callback_scheme',
        label: 'Callback URL HTTPS transport',
        status: callbackHttps ? 'pass' : 'warn',
        detail: callbackHttps
          ? `Exact callback URI uses HTTPS (${callbackUrl}).`
          : `Using HTTP (${callbackUrl}); production providers require HTTPS.`,
      },
      {
        id: 'encryption_key',
        label: 'Secret encryption key available',
        status: encryptionKeyConfigured ? 'pass' : 'fail',
        detail: encryptionKeyConfigured
          ? 'AUTH_ENCRYPTION_KEY is configured for encrypted secret storage.'
          : 'Configure AUTH_ENCRYPTION_KEY (32-byte base64) before storing secrets.',
      },
      {
        id: 'domain_allowlist',
        label: 'Email domain restriction',
        status: effective.allowedDomains.length > 0 ? 'pass' : 'warn',
        detail:
          effective.allowedDomains.length > 0
            ? `Restricted to: ${effective.allowedDomains.join(', ')}`
            : 'All verified emails accepted. Add domains to restrict to your organization.',
      },
    ];

    return {
      provider,
      enabled: effective.enabled,
      configured: effective.configured,
      clientIdSource: effective.clientIdSource,
      secretSource: effective.secretSource,
      callbackUrl,
      authorizeEndpoint,
      tokenEndpoint,
      scopes,
      pkceRequired,
      allowedDomains: effective.allowedDomains,
      encryptionKeyConfigured,
      linkedPrincipalCount: Number(linkedRows.rows[0]?.total ?? 0),
      recentLogins24h,
      recentDenied24h,
      previewAuthorizeUrl,
      previewParams,
      checks,
    };
  }

  async beginAdminTestLink(
    actorPrincipalId: string,
    providerParam: string,
  ): Promise<{ url: string; nonce: string; expiresAt: Date }> {
    const provider = this.assertValidProvider(providerParam);
    const result = await this.beginAuthorization(
      provider,
      'link',
      actorPrincipalId,
    );
    await this.recordAudit(
      actorPrincipalId,
      'federation.test_initiated',
      'success',
      { provider },
    );
    return result;
  }

  async adminUnlinkIdentity(
    actorPrincipalId: string,
    targetPrincipalId: string,
    providerParam: string,
  ): Promise<{ unlinked: true; provider: FederationProviderKey }> {
    const provider = this.assertValidProvider(providerParam);
    const now = Date.now();

    await this.database.transaction(async (query) => {
      const existing = await query<{ id: string }>(
        'SELECT id FROM external_identities WHERE principal_id = ? AND provider = ? LIMIT 1',
        [targetPrincipalId, provider],
      );
      if (!existing.rows[0]) {
        throw new NotFoundException('Connected identity not found');
      }

      const [pwRows, passkeyRows, identityRows] = await Promise.all([
        query<{ id: string }>(
          "SELECT id FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
          [targetPrincipalId],
        ),
        query<{ id: string }>(
          'SELECT id FROM passkey_credentials WHERE principal_id = ? LIMIT 1',
          [targetPrincipalId],
        ),
        query<{ id: string }>(
          'SELECT id FROM external_identities WHERE principal_id = ?',
          [targetPrincipalId],
        ),
      ]);

      const hasPassword = pwRows.rows.length > 0;
      const hasPasskey = passkeyRows.rows.length > 0;
      const otherIdentities = identityRows.rows.length - 1;

      if (!hasPassword && !hasPasskey && otherIdentities < 1) {
        throw new ConflictException(
          'Principal must keep a password, passkey, or another sign-in provider before disconnecting this account',
        );
      }

      await query(
        'DELETE FROM external_identities WHERE principal_id = ? AND provider = ?',
        [targetPrincipalId, provider],
      );

      await query(
        `INSERT INTO audit_events (
           id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
         ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        [
          randomUUID(),
          actorPrincipalId,
          'admin.federation_unlinked',
          'success',
          JSON.stringify({ targetPrincipalId, provider }),
          now,
        ],
      );
    });

    return { unlinked: true, provider };
  }

  async beginAuthorization(
    providerParam: string,
    intent: 'login' | 'link' | 'step_up',
    principalId?: string,
    sessionId?: string,
  ): Promise<{ url: string; nonce: string; expiresAt: Date }> {
    const provider = this.assertValidProvider(providerParam);
    if (intent === 'link' && !principalId) {
      throw new UnauthorizedException('Authentication required to link account');
    }
    if (intent === 'step_up') {
      if (!principalId || !sessionId) {
        throw new UnauthorizedException(
          'Active session required for step-up verification',
        );
      }
      const linked = await this.database.query<{ id: string }>(
        'SELECT id FROM external_identities WHERE principal_id = ? AND provider = ? LIMIT 1',
        [principalId, provider],
      );
      if (linked.rows.length === 0) {
        throw new BadRequestException(
          `${provider === 'google' ? 'Google' : 'GitHub'} is not linked to your account`,
        );
      }
    }

    const config = await this.loadActiveProviderConfig(provider);
    if (!config.enabled || !config.configured || !config.clientId) {
      throw new BadRequestException(
        `${provider === 'google' ? 'Google' : 'GitHub'} SSO is not enabled or configured`,
      );
    }

    const state = randomBytes(32).toString('hex');
    const nonce = randomBytes(32).toString('hex');
    const pkce = createPkcePair();
    const now = Date.now();
    const expiresAt = now + STATE_TTL_MS;

    await this.database.query(
      'DELETE FROM federation_oauth_states WHERE expires_at <= ?',
      [now],
    );

    await this.database.query(
      `INSERT INTO federation_oauth_states (
         id, state_hash, nonce_hash, provider, code_verifier,
         intent, principal_id, session_id, expires_at, consumed_at, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
      [
        randomUUID(),
        sha256Hex(state),
        sha256Hex(nonce),
        provider,
        pkce.verifier,
        intent,
        intent === 'link' || intent === 'step_up' ? (principalId ?? null) : null,
        intent === 'step_up' ? (sessionId ?? null) : null,
        expiresAt,
        now,
      ],
    );

    const redirectUri = resolveFederationCallbackUrl();
    const url =
      provider === 'google'
        ? this.buildGoogleAuthUrl(config.clientId, redirectUri, state, pkce.challenge)
        : this.buildGitHubAuthUrl(config.clientId, redirectUri, state);

    return { url, nonce, expiresAt: new Date(expiresAt) };
  }

  async handleCallback(params: {
    code?: string;
    state?: string;
    error?: string;
    cookieNonce?: string;
  }): Promise<FederationCallbackResult> {
    const now = Date.now();

    if (params.error) {
      await this.recordAudit(null, 'federation.denied', 'failure', {
        reason: 'provider_error',
      });
      throw new UnauthorizedException('Upstream authentication was cancelled or denied');
    }

    if (!params.code || !params.state || !params.cookieNonce) {
      await this.recordAudit(null, 'federation.denied', 'failure', {
        reason: 'missing_callback_params',
      });
      throw new UnauthorizedException('Invalid OAuth callback parameters');
    }

    const stateHash = sha256Hex(params.state);
    const consumedState = await this.database.transaction(async (query) => {
      const existing = await query<OAuthStateRow>(
        'SELECT * FROM federation_oauth_states WHERE state_hash = ? LIMIT 1',
        [stateHash],
      );
      const row = existing.rows[0];
      if (!row || row.consumed_at !== null || row.expires_at <= now) {
        return null;
      }
      const updated = await query(
        'UPDATE federation_oauth_states SET consumed_at = ? WHERE id = ? AND consumed_at IS NULL AND expires_at > ?',
        [now, row.id, now],
      );
      if (updated.rowCount !== 1) return null;
      return row;
    });

    if (
      !consumedState ||
      !isFederationProviderKey(consumedState.provider) ||
      !constantTimeHashMatches(consumedState.nonce_hash, params.cookieNonce)
    ) {
      await this.recordAudit(
        consumedState?.principal_id ?? null,
        'federation.denied',
        'failure',
        { reason: 'invalid_or_replayed_state' },
      );
      throw new UnauthorizedException('Invalid or expired OAuth state');
    }

    const provider = consumedState.provider;
    const config = await this.loadActiveProviderConfig(provider);
    if (
      !config.enabled ||
      !config.configured ||
      !config.clientId ||
      !config.clientSecret
    ) {
      throw new BadRequestException('SSO provider is no longer available');
    }

    let profile: FederationProfile;
    try {
      profile = await this.oauthClient.exchangeCodeForProfile({
        provider,
        code: params.code,
        redirectUri: resolveFederationCallbackUrl(),
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        codeVerifier: consumedState.code_verifier,
      });
    } catch {
      await this.recordAudit(
        consumedState.principal_id,
        'federation.denied',
        'failure',
        { provider, reason: 'token_exchange_failed' },
      );
      throw new UnauthorizedException(
        'Unable to verify identity with upstream provider',
      );
    }

    if (!profile.email || !profile.emailVerified) {
      await this.recordAudit(
        consumedState.principal_id,
        'federation.denied',
        'failure',
        { provider, reason: 'unverified_email' },
      );
      throw new ForbiddenException(
        'A verified email address is required from the identity provider',
      );
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    if (config.allowedDomains.length > 0) {
      const domain = normalizedEmail.split('@')[1] ?? '';
      if (!config.allowedDomains.includes(domain)) {
        await this.recordAudit(
          consumedState.principal_id,
          'federation.denied',
          'failure',
          { provider, reason: 'domain_not_allowed' },
        );
        throw new ForbiddenException(
          'Your email domain is not allowed for this identity provider',
        );
      }
    }

    if (consumedState.intent === 'link') {
      if (!consumedState.principal_id) {
        throw new UnauthorizedException('Missing link session context');
      }
      await this.linkIdentity(consumedState.principal_id, provider, profile, now);
      return { ok: true, intent: 'link', provider };
    }

    if (consumedState.intent === 'step_up') {
      if (!consumedState.principal_id || !consumedState.session_id) {
        throw new UnauthorizedException('Missing step-up session context');
      }
      const stepUpValidUntil = await this.completeStepUp(
        consumedState.principal_id,
        consumedState.session_id,
        provider,
        profile,
        now,
      );
      return { ok: true, intent: 'step_up', provider, stepUpValidUntil };
    }

    const loginSession = await this.completeLogin(
      provider,
      profile,
      normalizedEmail,
      now,
    );
    return {
      ok: true,
      intent: 'login',
      provider,
      sessionToken: loginSession.token,
      expiresAt: loginSession.expiresAt.toISOString(),
      autoLinked: loginSession.autoLinked,
    };
  }

  async listLinkedIdentities(principalId: string): Promise<{
    identities: LinkedIdentityItem[];
  }> {
    const rows = await this.database.query<{
      id: string;
      provider: string;
      provider_user_id: string;
      email: string | null;
      display_name: string | null;
      linked_at: number;
      last_used_at: number | null;
    }>(
      `SELECT id, provider, provider_user_id, email, display_name, linked_at, last_used_at
       FROM external_identities
       WHERE principal_id = ?
       ORDER BY linked_at ASC`,
      [principalId],
    );

    return {
      identities: rows.rows.map((row) => ({
        id: row.id,
        provider: row.provider,
        providerUserId: row.provider_user_id,
        email: row.email,
        displayName: row.display_name,
        linkedAt: new Date(row.linked_at).toISOString(),
        lastUsedAt: row.last_used_at
          ? new Date(row.last_used_at).toISOString()
          : null,
      })),
    };
  }

  async unlinkIdentity(
    principalId: string,
    providerParam: string,
  ): Promise<{ unlinked: true; provider: FederationProviderKey }> {
    const provider = this.assertValidProvider(providerParam);
    const now = Date.now();

    await this.database.transaction(async (query) => {
      const existing = await query<{ id: string }>(
        'SELECT id FROM external_identities WHERE principal_id = ? AND provider = ? LIMIT 1',
        [principalId, provider],
      );
      if (!existing.rows[0]) {
        throw new NotFoundException('Connected identity not found');
      }

      const [pwRows, passkeyRows, identityRows] = await Promise.all([
        query<{ id: string }>(
          "SELECT id FROM credentials WHERE principal_id = ? AND kind = 'password' LIMIT 1",
          [principalId],
        ),
        query<{ id: string }>(
          'SELECT id FROM passkey_credentials WHERE principal_id = ? LIMIT 1',
          [principalId],
        ),
        query<{ id: string }>(
          'SELECT id FROM external_identities WHERE principal_id = ?',
          [principalId],
        ),
      ]);

      const hasPassword = pwRows.rows.length > 0;
      const hasPasskey = passkeyRows.rows.length > 0;
      const otherIdentities = identityRows.rows.length - 1;

      if (!hasPassword && !hasPasskey && otherIdentities < 1) {
        throw new ConflictException(
          'Add a password, passkey, or another sign-in provider before disconnecting this account',
        );
      }

      await query(
        'DELETE FROM external_identities WHERE principal_id = ? AND provider = ?',
        [principalId, provider],
      );

      await query(
        `INSERT INTO audit_events (
           id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
         ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        [
          randomUUID(),
          principalId,
          'federation.unlinked',
          'success',
          JSON.stringify({ provider }),
          now,
        ],
      );
    });

    return { unlinked: true, provider };
  }

  private async linkIdentity(
    principalId: string,
    provider: FederationProviderKey,
    profile: FederationProfile,
    now: number,
  ): Promise<void> {
    await this.database.transaction(async (query) => {
      const principalRow = await query<{ status: string }>(
        'SELECT status FROM principals WHERE id = ? LIMIT 1',
        [principalId],
      );
      if (principalRow.rows[0]?.status !== 'active') {
        throw new UnauthorizedException('Account is inactive');
      }

      const conflict = await query<{ principal_id: string }>(
        'SELECT principal_id FROM external_identities WHERE provider = ? AND provider_user_id = ? LIMIT 1',
        [provider, profile.providerUserId],
      );
      if (conflict.rows[0] && conflict.rows[0].principal_id !== principalId) {
        throw new ConflictException(
          'This external account is already linked to another user',
        );
      }

      const sameProvider = await query<{ id: string }>(
        'SELECT id FROM external_identities WHERE principal_id = ? AND provider = ? LIMIT 1',
        [principalId, provider],
      );

      if (sameProvider.rows[0]) {
        await query(
          `UPDATE external_identities
           SET provider_user_id = ?, email = ?, display_name = ?, last_used_at = ?
           WHERE id = ?`,
          [
            profile.providerUserId,
            profile.email,
            profile.displayName,
            now,
            sameProvider.rows[0].id,
          ],
        );
      } else {
        await query(
          `INSERT INTO external_identities (
             id, principal_id, provider, provider_user_id, email, display_name, linked_at, last_used_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            principalId,
            provider,
            profile.providerUserId,
            profile.email,
            profile.displayName,
            now,
            now,
          ],
        );
      }

      await query(
        `INSERT INTO audit_events (
           id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
         ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        [
          randomUUID(),
          principalId,
          'federation.linked',
          'success',
          JSON.stringify({ provider }),
          now,
        ],
      );
    });
  }

  private async completeStepUp(
    principalId: string,
    sessionId: string,
    provider: FederationProviderKey,
    profile: FederationProfile,
    now: number,
  ): Promise<string> {
    return this.database.transaction(async (query) => {
      const principalRow = await query<{ status: string }>(
        'SELECT status FROM principals WHERE id = ? LIMIT 1',
        [principalId],
      );
      if (principalRow.rows[0]?.status !== 'active') {
        throw new UnauthorizedException('Account is inactive');
      }
      const identityRow = await query<{ id: string; principal_id: string }>(
        'SELECT id, principal_id FROM external_identities WHERE provider = ? AND provider_user_id = ? LIMIT 1',
        [provider, profile.providerUserId],
      );
      if (
        !identityRow.rows[0] ||
        identityRow.rows[0].principal_id !== principalId
      ) {
        await query(
          `INSERT INTO audit_events (
             id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
           ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
          [
            randomUUID(),
            principalId,
            'auth.step_up_denied',
            'failure',
            JSON.stringify({ provider, reason: 'identity_mismatch' }),
            now,
          ],
        );
        throw new ForbiddenException(
          'Re-authenticated external account does not match your linked identity',
        );
      }

      const { policy } = await loadSecurityPolicy(query);
      const updated = await query(
        'UPDATE auth_sessions SET step_up_verified_at = ? WHERE id = ? AND principal_id = ? AND revoked_at IS NULL AND expires_at > ?',
        [now, sessionId, principalId, now],
      );
      if (updated.rowCount !== 1) {
        throw new UnauthorizedException('Session is no longer active');
      }

      await query(
        'UPDATE external_identities SET email = ?, display_name = ?, last_used_at = ? WHERE id = ?',
        [profile.email, profile.displayName, now, identityRow.rows[0].id],
      );
      await query(
        `INSERT INTO audit_events (
           id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
         ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        [
          randomUUID(),
          principalId,
          'auth.step_up_verified',
          'success',
          JSON.stringify({ method: `sso_${provider}` }),
          now,
        ],
      );
      return stepUpValidUntilIso(now, policy.stepUpTtlMs, now)!;
    });
  }

  private async completeLogin(
    provider: FederationProviderKey,
    profile: FederationProfile,
    normalizedEmail: string,
    now: number,
  ): Promise<{ token: string; expiresAt: Date; autoLinked: boolean }> {
    const sessionToken = randomBytes(32).toString('base64url');
    let sessionExpiresAt = now;
    let autoLinked = false;

    await this.database.transaction(async (query) => {
      const { policy } = await loadSecurityPolicy(query);
      sessionExpiresAt = now + policy.sessionAbsoluteTtlMs;
      const existingIdentity = await query<{
        id: string;
        principal_id: string;
      }>(
        'SELECT id, principal_id FROM external_identities WHERE provider = ? AND provider_user_id = ? LIMIT 1',
        [provider, profile.providerUserId],
      );

      let principalId: string;
      let provisioned = false;

      if (existingIdentity.rows[0]) {
        principalId = existingIdentity.rows[0].principal_id;
        const principalRow = await query<{ status: string }>(
          'SELECT status FROM principals WHERE id = ? LIMIT 1',
          [principalId],
        );
        if (principalRow.rows[0]?.status !== 'active') {
          throw new ForbiddenException('Account is suspended');
        }
        await query(
          'UPDATE external_identities SET email = ?, display_name = ?, last_used_at = ? WHERE id = ?',
          [profile.email, profile.displayName, now, existingIdentity.rows[0].id],
        );
      } else {
        const emailRow = await query<{
          principal_id: string;
          verified_at: number | null;
        }>(
          'SELECT principal_id, verified_at FROM email_addresses WHERE normalized_email = ? LIMIT 1',
          [normalizedEmail],
        );

        if (emailRow.rows[0]) {
          if (!emailRow.rows[0].verified_at) {
            throw new ForbiddenException(
              'Verify your existing account email before signing in with SSO',
            );
          }
          principalId = emailRow.rows[0].principal_id;
          const principalRow = await query<{ status: string }>(
            'SELECT status FROM principals WHERE id = ? LIMIT 1',
            [principalId],
          );
          if (principalRow.rows[0]?.status !== 'active') {
            throw new ForbiddenException('Account is suspended');
          }
          autoLinked = true;
        } else {
          principalId = randomUUID();
          provisioned = true;
          await query(
            `INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at)
             VALUES (?, ?, ?, 'member', 'active', ?, ?)`,
            [principalId, randomUUID(), profile.displayName, now, now],
          );
          await query(
            `INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [
              randomUUID(),
              principalId,
              profile.email!.trim(),
              normalizedEmail,
              now,
              now,
            ],
          );
        }

        const existingSlot = await query<{ id: string }>(
          'SELECT id FROM external_identities WHERE principal_id = ? AND provider = ? LIMIT 1',
          [principalId, provider],
        );
        if (existingSlot.rows[0]) {
          throw new ConflictException(
            'This account is already linked to a different profile for this provider',
          );
        }

        await query(
          `INSERT INTO external_identities (
             id, principal_id, provider, provider_user_id, email, display_name, linked_at, last_used_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            randomUUID(),
            principalId,
            provider,
            profile.providerUserId,
            profile.email,
            profile.displayName,
            now,
            now,
          ],
        );
      }

      await enforceConcurrentSessionLimit(
        query,
        principalId,
        policy.maxConcurrentSessions,
        now,
      );

      await query(
        `INSERT INTO auth_sessions (
           id, principal_id, token_hash, expires_at, last_activity_at, revoked_at, created_at
         ) VALUES (?, ?, ?, ?, ?, NULL, ?)`,
        [
          randomUUID(),
          principalId,
          sha256Hex(sessionToken),
          sessionExpiresAt,
          now,
          now,
        ],
      );

      if (autoLinked) {
        await query(
          `INSERT INTO audit_events (
             id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
           ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
          [
            randomUUID(),
            principalId,
            'federation.auto_linked',
            'success',
            JSON.stringify({ provider, email: normalizedEmail }),
            now,
          ],
        );
      }

      await query(
        `INSERT INTO audit_events (
           id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
         ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
        [
          randomUUID(),
          principalId,
          'federation.login',
          'success',
          JSON.stringify({ provider, provisioned, autoLinked }),
          now,
        ],
      );
    });

    return {
      token: sessionToken,
      expiresAt: new Date(sessionExpiresAt),
      autoLinked,
    };
  }

  private assertValidProvider(value: string): FederationProviderKey {
    const normalized = value.trim().toLowerCase();
    if (!isFederationProviderKey(normalized)) {
      throw new BadRequestException(`Unsupported SSO provider: ${value}`);
    }
    return normalized;
  }

  private async loadActiveProviderConfig(provider: FederationProviderKey) {
    const rows = await this.database.query<FederationProviderRow>(
      'SELECT * FROM federation_providers WHERE provider = ? LIMIT 1',
      [provider],
    );
    return this.resolveEffectiveConfig(provider, rows.rows[0]);
  }

  private resolveEffectiveConfig(
    provider: FederationProviderKey,
    row?: FederationProviderRow,
  ): {
    enabled: boolean;
    configured: boolean;
    clientId: string | null;
    clientIdSource: 'database' | 'env' | 'none';
    clientSecret: string | null;
    secretSource: 'database' | 'env' | 'none';
    allowedDomains: string[];
  } {
    const env = readEnvCredentials(provider);
    const dbClientId = row?.client_id?.trim() || null;
    const clientId = dbClientId ?? env.clientId;
    const clientIdSource: 'database' | 'env' | 'none' = dbClientId
      ? 'database'
      : env.clientId
        ? 'env'
        : 'none';

    let dbSecret: string | null = null;
    if (row?.encrypted_client_secret) {
      try {
        dbSecret = decryptSecret(row.encrypted_client_secret);
      } catch {
        dbSecret = null;
      }
    }
    const clientSecret = dbSecret ?? env.clientSecret;
    const secretSource: 'database' | 'env' | 'none' = dbSecret
      ? 'database'
      : env.clientSecret
        ? 'env'
        : 'none';

    const configured = Boolean(clientId && clientSecret);
    // If no DB row exists yet, enable automatically when env vars are set
    const enabled = row ? Boolean(row.enabled) : configured;

    return {
      enabled,
      configured,
      clientId,
      clientIdSource,
      clientSecret,
      secretSource,
      allowedDomains: parseDomainsJson(row?.allowed_domains_json),
    };
  }

  private toAdminView(
    provider: FederationProviderKey,
    row?: FederationProviderRow,
  ): AdminFederationProvider {
    const env = readEnvCredentials(provider);
    const dbClientId = row?.client_id?.trim() || null;
    const clientId = dbClientId ?? env.clientId ?? '';
    const clientIdSource: 'database' | 'env' | 'none' = dbClientId
      ? 'database'
      : env.clientId
        ? 'env'
        : 'none';

    const hasDbSecret = Boolean(row?.encrypted_client_secret);
    const hasEnvSecret = Boolean(env.clientSecret);
    const hasSecret = hasDbSecret || hasEnvSecret;
    const secretSource: 'database' | 'env' | 'none' = hasDbSecret
      ? 'database'
      : hasEnvSecret
        ? 'env'
        : 'none';

    const configured = Boolean(clientId && hasSecret);
    const enabled = row ? Boolean(row.enabled) : configured;

    return {
      provider,
      enabled,
      configured,
      clientId,
      clientIdSource,
      hasSecret,
      secretSource,
      allowedDomains: parseDomainsJson(row?.allowed_domains_json),
      updatedAt: row ? new Date(row.updated_at).toISOString() : null,
      updatedByPrincipalId: row?.updated_by_principal_id ?? null,
    };
  }

  private buildGoogleAuthUrl(
    clientId: string,
    redirectUri: string,
    state: string,
    codeChallenge: string,
  ): string {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      code_challenge: codeChallenge,
      code_challenge_method: 'S256',
      prompt: 'select_account',
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
  }

  private buildGitHubAuthUrl(
    clientId: string,
    redirectUri: string,
    state: string,
  ): string {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: 'read:user user:email',
      state,
    });
    return `https://github.com/login/oauth/authorize?${params.toString()}`;
  }

  private async recordAudit(
    actorPrincipalId: string | null,
    eventType: string,
    outcome: 'success' | 'failure',
    metadata: Record<string, unknown>,
  ): Promise<void> {
    await this.database.query(
      `INSERT INTO audit_events (
         id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at
       ) VALUES (?, ?, ?, ?, NULL, ?, ?)`,
      [
        randomUUID(),
        actorPrincipalId,
        eventType,
        outcome,
        JSON.stringify(metadata),
        Date.now(),
      ],
    );
  }
}
