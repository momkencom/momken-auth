import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomBytes, randomUUID } from 'node:crypto';
import { ARGON2_OPTIONS } from '../auth/auth.service.js';
import { recordPasswordHistory } from '../auth/password-history.js';
import {
  loadSecurityPolicy,
  SECURITY_POLICY_ID,
  validatePasswordAgainstPolicy,
  validateSecurityPolicyInput,
  type SecurityPolicyConfig,
} from '../auth/security-policy.js';
import { DatabaseService } from '../database/database.service.js';
import { SigningKeyService } from '../oidc/signing-key.service.js';

export type OAuthClientGrantType =
  | 'authorization_code'
  | 'refresh_token'
  | 'client_credentials';

const VALID_GRANT_TYPES = new Set<OAuthClientGrantType>([
  'authorization_code',
  'refresh_token',
  'client_credentials',
]);
const SCOPE_TOKEN_PATTERN = /^[a-zA-Z0-9._:/-]{1,64}$/;

function validateRedirectUris(
  uris: string[],
  options: { requireNonEmpty: boolean; fieldLabel: string },
): string[] {
  const normalized: string[] = [];
  for (const raw of uris) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    if (trimmed.includes('*')) {
      throw new BadRequestException(
        `Wildcard ${options.fieldLabel} are forbidden`,
      );
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new BadRequestException(
        `Invalid ${options.fieldLabel} entry: ${trimmed}`,
      );
    }
    if (parsed.hash || parsed.username || parsed.password) {
      throw new BadRequestException(
        `${options.fieldLabel} must not contain fragments or credentials`,
      );
    }
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalHttp) {
      throw new BadRequestException(
        `${options.fieldLabel} must use HTTPS (or http://localhost / http://127.0.0.1 for local development)`,
      );
    }
    normalized.push(parsed.toString());
  }
  const unique = Array.from(new Set(normalized));
  if (options.requireNonEmpty && unique.length === 0) {
    throw new BadRequestException(
      `At least one valid redirect URI is required when authorization_code grant is enabled`,
    );
  }
  return unique;
}

function validateGrantTypes(
  clientType: 'public' | 'confidential',
  grantTypes?: readonly string[],
): OAuthClientGrantType[] {
  const list = grantTypes ?? ['authorization_code', 'refresh_token'];
  const unique = Array.from(new Set(list.map((g) => g.trim()).filter(Boolean)));
  if (unique.length === 0) {
    throw new BadRequestException(
      'Client must enable at least one OAuth grant type',
    );
  }
  for (const grantType of unique) {
    if (!VALID_GRANT_TYPES.has(grantType as OAuthClientGrantType)) {
      throw new BadRequestException(`Unsupported grant type: ${grantType}`);
    }
  }
  const validated = unique as OAuthClientGrantType[];
  if (clientType === 'public' && validated.includes('client_credentials')) {
    throw new BadRequestException(
      'Public clients cannot enable client_credentials grant',
    );
  }
  if (
    validated.includes('refresh_token') &&
    !validated.includes('authorization_code')
  ) {
    throw new BadRequestException(
      'refresh_token grant requires authorization_code grant to be enabled',
    );
  }
  return validated;
}

function validateScopes(
  scopes: string[] | undefined,
  grantTypes: readonly OAuthClientGrantType[],
): string[] {
  const usesAuthCode = grantTypes.includes('authorization_code');
  const list =
    scopes ??
    (usesAuthCode ? ['openid', 'profile', 'email'] : []);
  const unique = Array.from(new Set(list.map((s) => s.trim()).filter(Boolean)));
  if (unique.length === 0) {
    throw new BadRequestException(
      'At least one allowed scope is required for this client',
    );
  }
  if (usesAuthCode && !unique.includes('openid')) {
    throw new BadRequestException(
      'Client allowedScopes must include openid when authorization_code grant is enabled',
    );
  }
  for (const scope of unique) {
    if (!SCOPE_TOKEN_PATTERN.test(scope)) {
      throw new BadRequestException(`Invalid scope format: ${scope}`);
    }
  }
  if (!usesAuthCode && unique.every((s) => s === 'openid' || s === 'offline_access')) {
    throw new BadRequestException(
      'client_credentials-only clients must include at least one custom API scope',
    );
  }
  return unique;
}

function parseJsonStringArray(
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

@Injectable()
export class AdminService {
  constructor(
    private readonly database: DatabaseService,
    private readonly signingKeys: SigningKeyService,
  ) {}

  async listPrincipals(limit = 50): Promise<{
    principals: Array<{
      id: string;
      subject: string;
      email: string | null;
      displayName: string | null;
      role: string;
      status: string;
      verifiedAt: Date | null;
      createdAt: Date;
    }>;
  }> {
    const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
    const rows = await this.database.query<{
      id: string;
      subject: string;
      email: string | null;
      display_name: string | null;
      role: string;
      status: string;
      verified_at: number | null;
      created_at: number;
    }>(
      `SELECT p.id, p.subject, e.email, p.display_name, p.role, p.status, e.verified_at, p.created_at
       FROM principals p
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       ORDER BY p.created_at DESC
       LIMIT ?`,
      [safeLimit],
    );

    return {
      principals: rows.rows.map((row) => ({
        id: row.id,
        subject: row.subject,
        email: row.email,
        displayName: row.display_name,
        role: row.role,
        status: row.status,
        verifiedAt: row.verified_at !== null ? new Date(row.verified_at) : null,
        createdAt: new Date(row.created_at),
      })),
    };
  }

  async updatePrincipalStatus(
    actorPrincipalId: string,
    targetPrincipalId: string,
    status: 'active' | 'suspended',
  ): Promise<{ id: string; status: 'active' | 'suspended' }> {
    if (actorPrincipalId === targetPrincipalId && status === 'suspended') {
      throw new BadRequestException(
        'Administrators cannot suspend their own account',
      );
    }

    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const result = await query(
        'UPDATE principals SET status = ?, updated_at = ? WHERE id = ?',
        [status, now, targetPrincipalId],
      );
      if (result.rowCount !== 1) return false;
      if (status === 'suspended') {
        await query(
          'UPDATE auth_sessions SET revoked_at = ? WHERE principal_id = ? AND revoked_at IS NULL',
          [now, targetPrincipalId],
        );
      }
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.principal_status_updated',
          'success',
          JSON.stringify({ targetPrincipalId, status }),
          now,
        ],
      );
      return true;
    });

    if (!updated) throw new NotFoundException('Principal not found');
    return { id: targetPrincipalId, status };
  }

  async createPrincipal(
    actorPrincipalId: string,
    input: {
      email: string;
      password: string;
      displayName?: string;
      role?: 'user' | 'admin';
      verified?: boolean;
    },
  ): Promise<{
    id: string;
    subject: string;
    email: string;
    displayName: string | null;
    role: 'user' | 'admin';
    status: 'active';
    verifiedAt: Date | null;
    createdAt: Date;
  }> {
    const email = input.email.trim().normalize('NFKC').toLowerCase();
    const role = input.role ?? 'user';
    const verified = input.verified ?? true;
    const displayName = input.displayName?.trim() || null;
    const { policy } = await loadSecurityPolicy(
      this.database.query.bind(this.database),
    );
    const passwordCheck = validatePasswordAgainstPolicy(input.password, policy, {
      email,
      displayName,
    });
    if (!passwordCheck.valid) {
      throw new BadRequestException(passwordCheck.errors[0]);
    }
    const passwordHash = await hash(input.password, ARGON2_OPTIONS);
    const now = Date.now();
    const principalId = randomUUID();
    const subject = randomUUID();
    const verifiedAt = verified ? now : null;

    await this.database.transaction(async (query) => {
      const existing = await query<{ id: string }>(
        'SELECT id FROM email_addresses WHERE normalized_email = ? LIMIT 1',
        [email],
      );
      if (existing.rows.length > 0) {
        throw new ConflictException('Email address is already registered');
      }

      await query(
        'INSERT INTO principals (id, subject, display_name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [principalId, subject, displayName, role, 'active', now, now],
      );
      await query(
        'INSERT INTO email_addresses (id, principal_id, email, normalized_email, verified_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), principalId, input.email.trim(), email, verifiedAt, now],
      );
      await query(
        'INSERT INTO credentials (id, principal_id, kind, secret_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
        [randomUUID(), principalId, 'password', passwordHash, now, now],
      );
      await recordPasswordHistory(query, principalId, passwordHash, now);
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.principal_created',
          'success',
          JSON.stringify({ targetPrincipalId: principalId, role, verified }),
          now,
        ],
      );
    });

    return {
      id: principalId,
      subject,
      email: input.email.trim(),
      displayName,
      role,
      status: 'active',
      verifiedAt: verifiedAt !== null ? new Date(verifiedAt) : null,
      createdAt: new Date(now),
    };
  }

  async updatePrincipalRole(
    actorPrincipalId: string,
    targetPrincipalId: string,
    role: 'user' | 'admin',
  ): Promise<{ id: string; role: 'user' | 'admin' }> {
    if (actorPrincipalId === targetPrincipalId && role !== 'admin') {
      throw new BadRequestException(
        'Administrators cannot remove their own admin role',
      );
    }

    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const result = await query(
        'UPDATE principals SET role = ?, updated_at = ? WHERE id = ?',
        [role, now, targetPrincipalId],
      );
      if (result.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.principal_role_updated',
          'success',
          JSON.stringify({ targetPrincipalId, role }),
          now,
        ],
      );
      return true;
    });

    if (!updated) throw new NotFoundException('Principal not found');
    return { id: targetPrincipalId, role };
  }

  async listAuditEvents(limit = 50): Promise<{
    events: Array<{
      id: string;
      actorPrincipalId: string | null;
      eventType: string;
      outcome: string;
      metadata: Record<string, unknown>;
      occurredAt: Date;
    }>;
  }> {
    const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
    const rows = await this.database.query<{
      id: string;
      actor_principal_id: string | null;
      event_type: string;
      outcome: string;
      metadata_json: string | null;
      occurred_at: number;
    }>(
      'SELECT id, actor_principal_id, event_type, outcome, metadata_json, occurred_at FROM audit_events ORDER BY occurred_at DESC LIMIT ?',
      [safeLimit],
    );

    return {
      events: rows.rows.map((row) => ({
        id: row.id,
        actorPrincipalId: row.actor_principal_id,
        eventType: row.event_type,
        outcome: row.outcome,
        metadata: row.metadata_json
          ? (JSON.parse(row.metadata_json) as Record<string, unknown>)
          : {},
        occurredAt: new Date(row.occurred_at),
      })),
    };
  }

  async listSigningKeys(): Promise<{
    keys: Array<{
      id: string;
      kid: string;
      status: string;
      createdAt: Date;
      activatedAt: Date;
      retiredAt: Date | null;
    }>;
  }> {
    const rows = await this.database.query<{
      id: string;
      kid: string;
      status: string;
      created_at: number;
      activated_at: number;
      retired_at: number | null;
    }>(
      'SELECT id, kid, status, created_at, activated_at, retired_at FROM signing_keys ORDER BY created_at DESC',
    );
    return {
      keys: rows.rows.map((row) => ({
        id: row.id,
        kid: row.kid,
        status: row.status,
        createdAt: new Date(row.created_at),
        activatedAt: new Date(row.activated_at),
        retiredAt: row.retired_at !== null ? new Date(row.retired_at) : null,
      })),
    };
  }

  async rotateSigningKey(actorPrincipalId: string): Promise<{ kid: string }> {
    const kid = await this.signingKeys.rotateSigningKey();
    await this.database.query(
      'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
      [
        randomUUID(),
        actorPrincipalId,
        'admin.signing_key_rotated',
        'success',
        JSON.stringify({ kid }),
        Date.now(),
      ],
    );
    return { kid };
  }

  async revokeSigningKey(
    actorPrincipalId: string,
    kid: string,
  ): Promise<{ kid: string; status: 'revoked' }> {
    const now = Date.now();
    await this.database.transaction(async (query) => {
      const existing = await query<{ status: string }>(
        'SELECT status FROM signing_keys WHERE kid = ? LIMIT 1',
        [kid],
      );
      const record = existing.rows[0];
      if (!record) throw new NotFoundException('Signing key not found');
      if (record.status === 'active') {
        throw new BadRequestException(
          'Rotate the active signing key before revoking it',
        );
      }
      if (record.status === 'revoked') {
        throw new BadRequestException('Signing key is already revoked');
      }
      await query(
        "UPDATE signing_keys SET status = 'revoked', retired_at = COALESCE(retired_at, ?) WHERE kid = ?",
        [now, kid],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.signing_key_revoked',
          'success',
          JSON.stringify({ kid }),
          now,
        ],
      );
    });
    return { kid, status: 'revoked' };
  }

  async listClients(): Promise<{
    clients: Array<{
      id: string;
      clientId: string;
      name: string;
      clientType: string;
      redirectUris: string[];
      postLogoutRedirectUris: string[];
      allowedScopes: string[];
      grantTypes: OAuthClientGrantType[];
      consentPolicy: 'always' | 'remember' | 'first_party';
      enabled: boolean;
      createdAt: Date;
    }>;
  }> {
    const rows = await this.database.query<{
      id: string;
      client_id: string;
      name: string;
      client_type: string;
      redirect_uris_json: string;
      post_logout_redirect_uris_json: string | null;
      allowed_scopes_json: string;
      grant_types_json: string | null;
      consent_policy: string | null;
      enabled: number | boolean;
      created_at: number;
    }>(
      'SELECT id, client_id, name, client_type, redirect_uris_json, post_logout_redirect_uris_json, allowed_scopes_json, grant_types_json, consent_policy, enabled, created_at FROM application_clients ORDER BY created_at DESC',
    );

    return {
      clients: rows.rows.map((row) => ({
        id: row.id,
        clientId: row.client_id,
        name: row.name,
        clientType: row.client_type,
        redirectUris: parseJsonStringArray(row.redirect_uris_json, []),
        postLogoutRedirectUris: parseJsonStringArray(
          row.post_logout_redirect_uris_json,
          [],
        ),
        allowedScopes: parseJsonStringArray(row.allowed_scopes_json, [
          'openid',
          'profile',
          'email',
        ]),
        grantTypes: parseJsonStringArray(row.grant_types_json, [
          'authorization_code',
          'refresh_token',
        ]) as OAuthClientGrantType[],
        consentPolicy:
          row.consent_policy === 'remember' ||
          row.consent_policy === 'first_party'
            ? row.consent_policy
            : 'always',
        enabled: Boolean(row.enabled),
        createdAt: new Date(row.created_at),
      })),
    };
  }

  async createClient(
    actorPrincipalId: string,
    input: {
      name: string;
      clientType: 'public' | 'confidential';
      redirectUris?: string[];
      postLogoutRedirectUris?: string[];
      allowedScopes?: string[];
      grantTypes?: OAuthClientGrantType[];
      consentPolicy?: 'always' | 'remember' | 'first_party';
    },
  ): Promise<{
    clientId: string;
    name: string;
    clientType: 'public' | 'confidential';
    redirectUris: string[];
    postLogoutRedirectUris: string[];
    allowedScopes: string[];
    grantTypes: OAuthClientGrantType[];
    consentPolicy: 'always' | 'remember' | 'first_party';
    clientSecret?: string;
  }> {
    const grantTypes = validateGrantTypes(input.clientType, input.grantTypes);
    const redirectUris = validateRedirectUris(input.redirectUris ?? [], {
      requireNonEmpty: grantTypes.includes('authorization_code'),
      fieldLabel: 'redirect URIs',
    });
    const postLogoutRedirectUris = validateRedirectUris(
      input.postLogoutRedirectUris ?? [],
      {
        requireNonEmpty: false,
        fieldLabel: 'post-logout redirect URIs',
      },
    );
    const allowedScopes = validateScopes(input.allowedScopes, grantTypes);
    const consentPolicy = input.consentPolicy ?? 'always';
    const clientId = `momken_${randomBytes(12).toString('hex')}`;
    const clientSecret =
      input.clientType === 'confidential'
        ? randomBytes(32).toString('base64url')
        : undefined;
    const clientSecretHash = clientSecret
      ? await hash(clientSecret, ARGON2_OPTIONS)
      : null;
    const now = Date.now();

    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO application_clients (id, client_id, name, client_type, client_secret_hash, redirect_uris_json, post_logout_redirect_uris_json, allowed_scopes_json, grant_types_json, consent_policy, enabled, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          clientId,
          input.name.trim(),
          input.clientType,
          clientSecretHash,
          JSON.stringify(redirectUris),
          JSON.stringify(postLogoutRedirectUris),
          JSON.stringify(allowedScopes),
          JSON.stringify(grantTypes),
          consentPolicy,
          1,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.client_created',
          'success',
          JSON.stringify({
            clientId,
            clientType: input.clientType,
            grantTypes,
            consentPolicy,
          }),
          now,
        ],
      );
    });

    return {
      clientId,
      name: input.name.trim(),
      clientType: input.clientType,
      redirectUris,
      postLogoutRedirectUris,
      allowedScopes,
      grantTypes,
      consentPolicy,
      ...(clientSecret ? { clientSecret } : {}),
    };
  }

  async updateClient(
    actorPrincipalId: string,
    clientId: string,
    input: {
      name?: string;
      enabled?: boolean;
      redirectUris?: string[];
      postLogoutRedirectUris?: string[];
      allowedScopes?: string[];
      grantTypes?: OAuthClientGrantType[];
      consentPolicy?: 'always' | 'remember' | 'first_party';
    },
  ): Promise<{ updated: true; clientId: string }> {
    const existing = await this.database.query<{
      id: string;
      name: string;
      client_type: 'public' | 'confidential';
      enabled: number | boolean;
      redirect_uris_json: string;
      post_logout_redirect_uris_json: string | null;
      allowed_scopes_json: string;
      grant_types_json: string | null;
      consent_policy: string | null;
    }>(
      'SELECT id, name, client_type, enabled, redirect_uris_json, post_logout_redirect_uris_json, allowed_scopes_json, grant_types_json, consent_policy FROM application_clients WHERE client_id = ? LIMIT 1',
      [clientId],
    );
    const record = existing.rows[0];
    if (!record) throw new NotFoundException('Application client not found');

    const nextGrantTypes = validateGrantTypes(
      record.client_type,
      input.grantTypes ??
        parseJsonStringArray(record.grant_types_json, [
          'authorization_code',
          'refresh_token',
        ]),
    );
    const nextName = input.name?.trim() ?? record.name;
    const nextEnabled =
      input.enabled !== undefined ? input.enabled : Boolean(record.enabled);
    const nextRedirectUris = validateRedirectUris(
      input.redirectUris ?? parseJsonStringArray(record.redirect_uris_json, []),
      {
        requireNonEmpty: nextGrantTypes.includes('authorization_code'),
        fieldLabel: 'redirect URIs',
      },
    );
    const nextPostLogoutRedirectUris = validateRedirectUris(
      input.postLogoutRedirectUris ??
        parseJsonStringArray(record.post_logout_redirect_uris_json, []),
      {
        requireNonEmpty: false,
        fieldLabel: 'post-logout redirect URIs',
      },
    );
    const nextScopes = validateScopes(
      input.allowedScopes ??
        parseJsonStringArray(record.allowed_scopes_json, [
          'openid',
          'profile',
          'email',
        ]),
      nextGrantTypes,
    );
    const existingPolicy =
      record.consent_policy === 'remember' ||
      record.consent_policy === 'first_party'
        ? record.consent_policy
        : 'always';
    const nextConsentPolicy = input.consentPolicy ?? existingPolicy;
    const now = Date.now();

    await this.database.transaction(async (query) => {
      await query(
        'UPDATE application_clients SET name = ?, enabled = ?, redirect_uris_json = ?, post_logout_redirect_uris_json = ?, allowed_scopes_json = ?, grant_types_json = ?, consent_policy = ? WHERE client_id = ?',
        [
          nextName,
          nextEnabled ? 1 : 0,
          JSON.stringify(nextRedirectUris),
          JSON.stringify(nextPostLogoutRedirectUris),
          JSON.stringify(nextScopes),
          JSON.stringify(nextGrantTypes),
          nextConsentPolicy,
          clientId,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.client_updated',
          'success',
          JSON.stringify({
            clientId,
            enabled: nextEnabled,
            grantTypes: nextGrantTypes,
            consentPolicy: nextConsentPolicy,
          }),
          now,
        ],
      );
    });

    return { updated: true, clientId };
  }

  async getPrincipalDetail(principalId: string): Promise<{
    id: string;
    subject: string;
    email: string | null;
    displayName: string | null;
    role: string;
    status: string;
    verifiedAt: Date | null;
    createdAt: Date;
    mfaEnabled: boolean;
    recoveryCodesRemaining: number;
    passkeysCount: number;
    passkeys: Array<{
      credentialId: string;
      name: string;
      deviceType: string;
      backedUp: boolean;
      createdAt: Date;
      lastUsedAt: Date | null;
    }>;
    externalIdentities: Array<{
      id: string;
      provider: string;
      providerUserId: string;
      email: string | null;
      displayName: string | null;
      linkedAt: Date;
      lastUsedAt: Date | null;
    }>;
    activeSessionsCount: number;
    activeGrantsCount: number;
    recentEvents: Array<{
      id: string;
      eventType: string;
      outcome: string;
      occurredAt: Date;
      metadata: Record<string, unknown>;
    }>;
  }> {
    const rows = await this.database.query<{
      id: string;
      subject: string;
      email: string | null;
      display_name: string | null;
      role: string;
      status: string;
      verified_at: number | null;
      created_at: number;
    }>(
      `SELECT p.id, p.subject, e.email, p.display_name, p.role, p.status, e.verified_at, p.created_at
       FROM principals p
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       WHERE p.id = ? LIMIT 1`,
      [principalId],
    );
    const principal = rows.rows[0];
    if (!principal) throw new NotFoundException('Principal not found');

    const now = Date.now();
    const [
      mfaRows,
      recoveryRows,
      passkeyRows,
      externalIdentityRows,
      sessionRows,
      grantRows,
      auditRows,
    ] = await Promise.all([
      this.database.query<{ id: string }>(
        'SELECT id FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
        [principalId],
      ),
      this.database.query<{ total: number }>(
        'SELECT COUNT(*) AS total FROM mfa_recovery_codes WHERE principal_id = ? AND consumed_at IS NULL',
        [principalId],
      ),
      this.database.query<{
        credential_id: string;
        name: string;
        device_type: string;
        backed_up: boolean | number;
        created_at: number;
        last_used_at: number | null;
      }>(
        'SELECT credential_id, name, device_type, backed_up, created_at, last_used_at FROM passkey_credentials WHERE principal_id = ? ORDER BY created_at DESC',
        [principalId],
      ),
      this.database.query<{
        id: string;
        provider: string;
        provider_user_id: string;
        email: string | null;
        display_name: string | null;
        linked_at: number;
        last_used_at: number | null;
      }>(
        'SELECT id, provider, provider_user_id, email, display_name, linked_at, last_used_at FROM external_identities WHERE principal_id = ? ORDER BY linked_at ASC',
        [principalId],
      ),
      this.database.query<{ total: number }>(
        'SELECT COUNT(*) AS total FROM auth_sessions WHERE principal_id = ? AND revoked_at IS NULL AND expires_at > ?',
        [principalId, now],
      ),
      this.database.query<{ total: number }>(
        'SELECT COUNT(*) AS total FROM oauth_token_families WHERE principal_id = ? AND revoked_at IS NULL',
        [principalId],
      ),
      this.database.query<{
        id: string;
        event_type: string;
        outcome: string;
        metadata_json: string | null;
        occurred_at: number;
      }>(
        'SELECT id, event_type, outcome, metadata_json, occurred_at FROM audit_events WHERE actor_principal_id = ? ORDER BY occurred_at DESC LIMIT 10',
        [principalId],
      ),
    ]);

    const passkeys = passkeyRows.rows.map((row) => ({
      credentialId: row.credential_id,
      name: row.name,
      deviceType: row.device_type,
      backedUp: Boolean(row.backed_up),
      createdAt: new Date(row.created_at),
      lastUsedAt: row.last_used_at === null ? null : new Date(row.last_used_at),
    }));

    const externalIdentities = externalIdentityRows.rows.map((row) => ({
      id: row.id,
      provider: row.provider,
      providerUserId: row.provider_user_id,
      email: row.email,
      displayName: row.display_name,
      linkedAt: new Date(row.linked_at),
      lastUsedAt: row.last_used_at === null ? null : new Date(row.last_used_at),
    }));

    return {
      id: principal.id,
      subject: principal.subject,
      email: principal.email,
      displayName: principal.display_name,
      role: principal.role,
      status: principal.status,
      verifiedAt:
        principal.verified_at !== null ? new Date(principal.verified_at) : null,
      createdAt: new Date(principal.created_at),
      mfaEnabled: mfaRows.rows.length > 0,
      recoveryCodesRemaining: Number(recoveryRows.rows[0]?.total ?? 0),
      passkeysCount: passkeys.length,
      passkeys,
      externalIdentities,
      activeSessionsCount: Number(sessionRows.rows[0]?.total ?? 0),
      activeGrantsCount: Number(grantRows.rows[0]?.total ?? 0),
      recentEvents: auditRows.rows.map((ev) => ({
        id: ev.id,
        eventType: ev.event_type,
        outcome: ev.outcome,
        occurredAt: new Date(ev.occurred_at),
        metadata: ev.metadata_json
          ? (JSON.parse(ev.metadata_json) as Record<string, unknown>)
          : {},
      })),
    };
  }

  async verifyPrincipalEmail(
    actorPrincipalId: string,
    targetPrincipalId: string,
  ): Promise<{ id: string; verifiedAt: Date }> {
    const now = Date.now();
    const verifiedAt = await this.database.transaction(async (query) => {
      const existing = await query<{ verified_at: number | null }>(
        'SELECT verified_at FROM email_addresses WHERE principal_id = ? LIMIT 1',
        [targetPrincipalId],
      );
      if (existing.rows.length === 0) {
        throw new NotFoundException('Principal email not found');
      }
      const nextVerifiedAt = existing.rows[0]!.verified_at ?? now;
      if (existing.rows[0]!.verified_at === null) {
        await query(
          'UPDATE email_addresses SET verified_at = ? WHERE principal_id = ? AND verified_at IS NULL',
          [nextVerifiedAt, targetPrincipalId],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            actorPrincipalId,
            'admin.principal_email_verified',
            'success',
            JSON.stringify({ targetPrincipalId }),
            now,
          ],
        );
      }
      return nextVerifiedAt;
    });

    return { id: targetPrincipalId, verifiedAt: new Date(verifiedAt) };
  }

  async revokePrincipalSessions(
    actorPrincipalId: string,
    targetPrincipalId: string,
  ): Promise<{ revokedCount: number }> {
    const now = Date.now();
    const revokedCount = await this.database.transaction(async (query) => {
      const principalRows = await query<{ id: string }>(
        'SELECT id FROM principals WHERE id = ? LIMIT 1',
        [targetPrincipalId],
      );
      if (principalRows.rows.length === 0) {
        throw new NotFoundException('Principal not found');
      }
      const result = await query(
        'UPDATE auth_sessions SET revoked_at = ? WHERE principal_id = ? AND revoked_at IS NULL',
        [now, targetPrincipalId],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.principal_sessions_revoked',
          'success',
          JSON.stringify({
            targetPrincipalId,
            revokedCount: result.rowCount,
          }),
          now,
        ],
      );
      return result.rowCount;
    });

    return { revokedCount };
  }

  async resetPrincipalMfa(
    actorPrincipalId: string,
    targetPrincipalId: string,
  ): Promise<{ reset: true }> {
    const now = Date.now();
    await this.database.transaction(async (query) => {
      const principalRows = await query<{ id: string }>(
        'SELECT id FROM principals WHERE id = ? LIMIT 1',
        [targetPrincipalId],
      );
      if (principalRows.rows.length === 0) {
        throw new NotFoundException('Principal not found');
      }
      await query('DELETE FROM mfa_recovery_codes WHERE principal_id = ?', [
        targetPrincipalId,
      ]);
      await query('DELETE FROM mfa_totp_factors WHERE principal_id = ?', [
        targetPrincipalId,
      ]);
      await query(
        'UPDATE mfa_login_challenges SET consumed_at = ? WHERE principal_id = ? AND consumed_at IS NULL',
        [now, targetPrincipalId],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.principal_mfa_reset',
          'success',
          JSON.stringify({ targetPrincipalId }),
          now,
        ],
      );
    });

    return { reset: true };
  }

  async rotateClientSecret(
    actorPrincipalId: string,
    clientId: string,
  ): Promise<{ clientId: string; clientSecret: string }> {
    const existing = await this.database.query<{ client_type: string }>(
      'SELECT client_type FROM application_clients WHERE client_id = ? LIMIT 1',
      [clientId],
    );
    const client = existing.rows[0];
    if (!client) throw new NotFoundException('Application client not found');
    if (client.client_type !== 'confidential') {
      throw new BadRequestException(
        'Public clients do not possess a client secret',
      );
    }

    const clientSecret = randomBytes(32).toString('base64url');
    const clientSecretHash = await hash(clientSecret, ARGON2_OPTIONS);
    const now = Date.now();

    await this.database.transaction(async (query) => {
      await query(
        'UPDATE application_clients SET client_secret_hash = ? WHERE client_id = ?',
        [clientSecretHash, clientId],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.client_secret_rotated',
          'success',
          JSON.stringify({ clientId }),
          now,
        ],
      );
    });

    return { clientId, clientSecret };
  }

  async listOAuthGrants(limit = 50): Promise<{
    grants: Array<{
      id: string;
      grantType: 'authorization_code' | 'client_credentials';
      clientId: string;
      clientName: string;
      principalId: string | null;
      principalEmail: string | null;
      principalDisplayName: string | null;
      scope: string;
      expiresAt: Date | null;
      revokedAt: Date | null;
      createdAt: Date;
    }>;
  }> {
    const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
    const [familyRows, m2mRows] = await Promise.all([
      this.database.query<{
        id: string;
        client_id: string;
        client_name: string;
        principal_id: string;
        principal_email: string | null;
        principal_display_name: string | null;
        scope: string;
        revoked_at: number | null;
        created_at: number;
      }>(
        `SELECT f.id, f.client_id, c.name AS client_name, f.principal_id,
                e.email AS principal_email, p.display_name AS principal_display_name,
                f.scope, f.revoked_at, f.created_at
         FROM oauth_token_families f
         INNER JOIN application_clients c ON c.client_id = f.client_id
         INNER JOIN principals p ON p.id = f.principal_id
         LEFT JOIN email_addresses e ON e.principal_id = p.id
         ORDER BY f.created_at DESC
         LIMIT ?`,
        [safeLimit],
      ),
      this.database.query<{
        id: string;
        client_id: string;
        client_name: string;
        scope: string;
        expires_at: number;
        revoked_at: number | null;
        created_at: number;
      }>(
        `SELECT m.id, m.client_id, c.name AS client_name, m.scope, m.expires_at, m.revoked_at, m.created_at
         FROM oauth_m2m_tokens m
         INNER JOIN application_clients c ON c.client_id = m.client_id
         ORDER BY m.created_at DESC
         LIMIT ?`,
        [safeLimit],
      ),
    ]);

    const combined = [
      ...familyRows.rows.map((row) => ({
        id: row.id,
        grantType: 'authorization_code' as const,
        clientId: row.client_id,
        clientName: row.client_name,
        principalId: row.principal_id,
        principalEmail: row.principal_email,
        principalDisplayName: row.principal_display_name,
        scope: row.scope,
        expiresAt: null,
        revokedAt: row.revoked_at !== null ? new Date(row.revoked_at) : null,
        createdAt: new Date(row.created_at),
      })),
      ...m2mRows.rows.map((row) => ({
        id: row.id,
        grantType: 'client_credentials' as const,
        clientId: row.client_id,
        clientName: row.client_name,
        principalId: null,
        principalEmail: null,
        principalDisplayName: null,
        scope: row.scope,
        expiresAt: new Date(row.expires_at),
        revokedAt: row.revoked_at !== null ? new Date(row.revoked_at) : null,
        createdAt: new Date(row.created_at),
      })),
    ]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, safeLimit);

    return { grants: combined };
  }

  async revokeOAuthGrant(
    actorPrincipalId: string,
    familyId: string,
  ): Promise<{ revoked: true; id: string }> {
    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
      const familyRows = await query<{
        principal_id: string;
        client_id: string;
      }>(
        'SELECT principal_id, client_id FROM oauth_token_families WHERE id = ? AND revoked_at IS NULL LIMIT 1',
        [familyId],
      );
      const family = familyRows.rows[0];
      if (family) {
        const result = await query(
          'UPDATE oauth_token_families SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
          [now, familyId],
        );
        if (result.rowCount !== 1) return false;
        await query(
          'UPDATE oauth_tokens SET revoked_at = ? WHERE family_id = ? AND revoked_at IS NULL',
          [now, familyId],
        );
        await query(
          'UPDATE oauth_consents SET revoked_at = ?, updated_at = ? WHERE principal_id = ? AND client_id = ? AND revoked_at IS NULL',
          [now, now, family.principal_id, family.client_id],
        );
        await query(
          'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
          [
            randomUUID(),
            actorPrincipalId,
            'admin.oauth_grant_revoked',
            'success',
            JSON.stringify({ familyId, grantType: 'authorization_code' }),
            now,
          ],
        );
        return true;
      }

      const m2mResult = await query(
        'UPDATE oauth_m2m_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
        [now, familyId],
      );
      if (m2mResult.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.oauth_grant_revoked',
          'success',
          JSON.stringify({ familyId, grantType: 'client_credentials' }),
          now,
        ],
      );
      return true;
    });
    if (!updated) throw new NotFoundException('Active OAuth grant not found');
    return { revoked: true, id: familyId };
  }

  async revokePrincipalPasskey(
    actorPrincipalId: string,
    targetPrincipalId: string,
    credentialId: string,
  ): Promise<{ removed: true; credentialId: string }> {
    const now = Date.now();
    await this.database.transaction(async (query) => {
      const principalRows = await query<{ id: string }>(
        'SELECT id FROM principals WHERE id = ? LIMIT 1',
        [targetPrincipalId],
      );
      if (principalRows.rows.length === 0) {
        throw new NotFoundException('Principal not found');
      }
      const deleted = await query(
        'DELETE FROM passkey_credentials WHERE principal_id = ? AND credential_id = ?',
        [targetPrincipalId, credentialId],
      );
      if (deleted.rowCount !== 1) {
        throw new NotFoundException('Passkey not found');
      }
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.principal_passkey_revoked',
          'success',
          JSON.stringify({ targetPrincipalId, credentialId }),
          now,
        ],
      );
    });

    return { removed: true, credentialId };
  }

  async getSecurityPolicy(): Promise<
    SecurityPolicyConfig & {
      updatedAt: Date | null;
      updatedByPrincipalId: string | null;
    }
  > {
    const { policy, updatedAt, updatedByPrincipalId } =
      await loadSecurityPolicy(this.database.query.bind(this.database));
    return {
      ...policy,
      updatedAt,
      updatedByPrincipalId,
    };
  }

  async updateSecurityPolicy(
    actorPrincipalId: string,
    input: Partial<SecurityPolicyConfig>,
  ): Promise<
    SecurityPolicyConfig & {
      updatedAt: Date;
      updatedByPrincipalId: string;
    }
  > {
    const now = Date.now();
    const saved = await this.database.transaction(async (query) => {
      const { policy: current } = await loadSecurityPolicy(query);
      const next: SecurityPolicyConfig = {
        requireAdminStrongAuth:
          input.requireAdminStrongAuth ?? current.requireAdminStrongAuth,
        sessionAbsoluteTtlMs:
          input.sessionAbsoluteTtlMs ?? current.sessionAbsoluteTtlMs,
        sessionIdleTimeoutMs:
          input.sessionIdleTimeoutMs ?? current.sessionIdleTimeoutMs,
        maxConcurrentSessions:
          input.maxConcurrentSessions ?? current.maxConcurrentSessions,
        stepUpTtlMs: input.stepUpTtlMs ?? current.stepUpTtlMs,
        passwordMinLength:
          input.passwordMinLength ?? current.passwordMinLength,
        passwordRequireUppercase:
          input.passwordRequireUppercase ?? current.passwordRequireUppercase,
        passwordRequireLowercase:
          input.passwordRequireLowercase ?? current.passwordRequireLowercase,
        passwordRequireNumber:
          input.passwordRequireNumber ?? current.passwordRequireNumber,
        passwordRequireSymbol:
          input.passwordRequireSymbol ?? current.passwordRequireSymbol,
        passwordMinUniqueChars:
          input.passwordMinUniqueChars ?? current.passwordMinUniqueChars,
        passwordMaxConsecutiveChars:
          input.passwordMaxConsecutiveChars ??
          current.passwordMaxConsecutiveChars,
        passwordDisallowUserInfo:
          input.passwordDisallowUserInfo ?? current.passwordDisallowUserInfo,
        passwordDisallowCommon:
          input.passwordDisallowCommon ?? current.passwordDisallowCommon,
        passwordMaxAgeDays:
          input.passwordMaxAgeDays ?? current.passwordMaxAgeDays,
        passwordMinAgeHours:
          input.passwordMinAgeHours ?? current.passwordMinAgeHours,
        passwordHistoryCount:
          input.passwordHistoryCount ?? current.passwordHistoryCount,
        passwordResetTtlMs:
          input.passwordResetTtlMs ?? current.passwordResetTtlMs,
        emailVerificationTtlMs:
          input.emailVerificationTtlMs ?? current.emailVerificationTtlMs,
      };

      try {
        validateSecurityPolicyInput(next);
      } catch (error) {
        throw new BadRequestException(
          error instanceof Error ? error.message : 'Invalid security policy',
        );
      }

      if (next.requireAdminStrongAuth) {
        const [totpRows, passkeyRows] = await Promise.all([
          query<{ id: string }>(
            'SELECT id FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
            [actorPrincipalId],
          ),
          query<{ id: string }>(
            'SELECT id FROM passkey_credentials WHERE principal_id = ? LIMIT 1',
            [actorPrincipalId],
          ),
        ]);
        if (totpRows.rows.length === 0 && passkeyRows.rows.length === 0) {
          throw new ConflictException(
            'Enroll TOTP or register a passkey on your account before enforcing administrator strong authentication',
          );
        }
      }

      await query(
        `INSERT INTO security_policies (
           id,
           require_admin_strong_auth,
           session_absolute_ttl_ms,
           session_idle_timeout_ms,
           max_concurrent_sessions,
           step_up_ttl_ms,
           password_min_length,
           password_require_uppercase,
           password_require_lowercase,
           password_require_number,
           password_require_symbol,
           password_min_unique_chars,
           password_max_consecutive_chars,
           password_disallow_user_info,
           password_disallow_common,
           password_max_age_days,
           password_min_age_hours,
           password_history_count,
           password_reset_ttl_ms,
           email_verification_ttl_ms,
           updated_by_principal_id,
           updated_at
         )
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           require_admin_strong_auth = EXCLUDED.require_admin_strong_auth,
           session_absolute_ttl_ms = EXCLUDED.session_absolute_ttl_ms,
           session_idle_timeout_ms = EXCLUDED.session_idle_timeout_ms,
           max_concurrent_sessions = EXCLUDED.max_concurrent_sessions,
           step_up_ttl_ms = EXCLUDED.step_up_ttl_ms,
           password_min_length = EXCLUDED.password_min_length,
           password_require_uppercase = EXCLUDED.password_require_uppercase,
           password_require_lowercase = EXCLUDED.password_require_lowercase,
           password_require_number = EXCLUDED.password_require_number,
           password_require_symbol = EXCLUDED.password_require_symbol,
           password_min_unique_chars = EXCLUDED.password_min_unique_chars,
           password_max_consecutive_chars = EXCLUDED.password_max_consecutive_chars,
           password_disallow_user_info = EXCLUDED.password_disallow_user_info,
           password_disallow_common = EXCLUDED.password_disallow_common,
           password_max_age_days = EXCLUDED.password_max_age_days,
           password_min_age_hours = EXCLUDED.password_min_age_hours,
           password_history_count = EXCLUDED.password_history_count,
           password_reset_ttl_ms = EXCLUDED.password_reset_ttl_ms,
           email_verification_ttl_ms = EXCLUDED.email_verification_ttl_ms,
           updated_by_principal_id = EXCLUDED.updated_by_principal_id,
           updated_at = EXCLUDED.updated_at`,
        [
          SECURITY_POLICY_ID,
          next.requireAdminStrongAuth,
          next.sessionAbsoluteTtlMs,
          next.sessionIdleTimeoutMs,
          next.maxConcurrentSessions,
          next.stepUpTtlMs,
          next.passwordMinLength,
          next.passwordRequireUppercase,
          next.passwordRequireLowercase,
          next.passwordRequireNumber,
          next.passwordRequireSymbol,
          next.passwordMinUniqueChars,
          next.passwordMaxConsecutiveChars,
          next.passwordDisallowUserInfo,
          next.passwordDisallowCommon,
          next.passwordMaxAgeDays,
          next.passwordMinAgeHours,
          next.passwordHistoryCount,
          next.passwordResetTtlMs,
          next.emailVerificationTtlMs,
          actorPrincipalId,
          now,
        ],
      );

      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.security_policy_updated',
          'success',
          JSON.stringify(next),
          now,
        ],
      );

      return next;
    });

    return {
      ...saved,
      updatedAt: new Date(now),
      updatedByPrincipalId: actorPrincipalId,
    };
  }
}
