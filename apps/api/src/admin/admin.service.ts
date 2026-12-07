import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from '@node-rs/argon2';
import { randomBytes, randomUUID } from 'node:crypto';
import { ARGON2_OPTIONS } from '../auth/auth.service.js';
import { DatabaseService } from '../database/database.service.js';
import { SigningKeyService } from '../oidc/signing-key.service.js';

const VALID_SCOPES = new Set(['openid', 'profile', 'email', 'offline_access']);

function validateRedirectUris(uris: string[]): string[] {
  const normalized: string[] = [];
  for (const raw of uris) {
    const trimmed = raw.trim();
    if (trimmed.includes('*')) {
      throw new BadRequestException(
        'Wildcard redirect URIs are forbidden',
      );
    }
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      throw new BadRequestException(`Invalid redirect URI: ${trimmed}`);
    }
    if (parsed.hash || parsed.username || parsed.password) {
      throw new BadRequestException(
        'Redirect URIs must not contain fragments or credentials',
      );
    }
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (parsed.protocol !== 'https:' && !isLocalHttp) {
      throw new BadRequestException(
        'Redirect URIs must use HTTPS (or http://localhost / http://127.0.0.1 for local development)',
      );
    }
    normalized.push(parsed.toString());
  }
  return Array.from(new Set(normalized));
}

function validateScopes(scopes?: string[]): string[] {
  const list = scopes ?? ['openid', 'profile', 'email'];
  const unique = Array.from(new Set(list.map((s) => s.trim()).filter(Boolean)));
  if (!unique.includes('openid')) {
    throw new BadRequestException('Client allowedScopes must include openid');
  }
  for (const scope of unique) {
    if (!VALID_SCOPES.has(scope)) {
      throw new BadRequestException(`Unsupported scope: ${scope}`);
    }
  }
  return unique;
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
      allowedScopes: string[];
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
      allowed_scopes_json: string;
      enabled: number | boolean;
      created_at: number;
    }>(
      'SELECT id, client_id, name, client_type, redirect_uris_json, allowed_scopes_json, enabled, created_at FROM application_clients ORDER BY created_at DESC',
    );

    return {
      clients: rows.rows.map((row) => ({
        id: row.id,
        clientId: row.client_id,
        name: row.name,
        clientType: row.client_type,
        redirectUris: JSON.parse(row.redirect_uris_json) as string[],
        allowedScopes: JSON.parse(row.allowed_scopes_json) as string[],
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
      redirectUris: string[];
      allowedScopes?: string[];
    },
  ): Promise<{
    clientId: string;
    name: string;
    clientType: 'public' | 'confidential';
    redirectUris: string[];
    allowedScopes: string[];
    clientSecret?: string;
  }> {
    const redirectUris = validateRedirectUris(input.redirectUris);
    const allowedScopes = validateScopes(input.allowedScopes);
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
        `INSERT INTO application_clients (id, client_id, name, client_type, client_secret_hash, redirect_uris_json, allowed_scopes_json, enabled, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          clientId,
          input.name.trim(),
          input.clientType,
          clientSecretHash,
          JSON.stringify(redirectUris),
          JSON.stringify(allowedScopes),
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
          JSON.stringify({ clientId, clientType: input.clientType }),
          now,
        ],
      );
    });

    return {
      clientId,
      name: input.name.trim(),
      clientType: input.clientType,
      redirectUris,
      allowedScopes,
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
      allowedScopes?: string[];
    },
  ): Promise<{ updated: true; clientId: string }> {
    const existing = await this.database.query<{
      id: string;
      name: string;
      enabled: number | boolean;
      redirect_uris_json: string;
      allowed_scopes_json: string;
    }>(
      'SELECT id, name, enabled, redirect_uris_json, allowed_scopes_json FROM application_clients WHERE client_id = ? LIMIT 1',
      [clientId],
    );
    const record = existing.rows[0];
    if (!record) throw new NotFoundException('Application client not found');

    const nextName = input.name?.trim() ?? record.name;
    const nextEnabled =
      input.enabled !== undefined ? input.enabled : Boolean(record.enabled);
    const nextRedirectUris = input.redirectUris
      ? validateRedirectUris(input.redirectUris)
      : (JSON.parse(record.redirect_uris_json) as string[]);
    const nextScopes = input.allowedScopes
      ? validateScopes(input.allowedScopes)
      : (JSON.parse(record.allowed_scopes_json) as string[]);
    const now = Date.now();

    await this.database.transaction(async (query) => {
      await query(
        'UPDATE application_clients SET name = ?, enabled = ?, redirect_uris_json = ?, allowed_scopes_json = ? WHERE client_id = ?',
        [
          nextName,
          nextEnabled ? 1 : 0,
          JSON.stringify(nextRedirectUris),
          JSON.stringify(nextScopes),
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
          JSON.stringify({ clientId, enabled: nextEnabled }),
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
    const [mfaRows, recoveryRows, sessionRows, grantRows, auditRows] =
      await Promise.all([
        this.database.query<{ id: string }>(
          'SELECT id FROM mfa_totp_factors WHERE principal_id = ? AND verified_at IS NOT NULL LIMIT 1',
          [principalId],
        ),
        this.database.query<{ total: number }>(
          'SELECT COUNT(*) AS total FROM mfa_recovery_codes WHERE principal_id = ? AND consumed_at IS NULL',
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
      clientId: string;
      clientName: string;
      principalId: string;
      principalEmail: string | null;
      principalDisplayName: string | null;
      scope: string;
      revokedAt: Date | null;
      createdAt: Date;
    }>;
  }> {
    const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
    const rows = await this.database.query<{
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
    );

    return {
      grants: rows.rows.map((row) => ({
        id: row.id,
        clientId: row.client_id,
        clientName: row.client_name,
        principalId: row.principal_id,
        principalEmail: row.principal_email,
        principalDisplayName: row.principal_display_name,
        scope: row.scope,
        revokedAt: row.revoked_at !== null ? new Date(row.revoked_at) : null,
        createdAt: new Date(row.created_at),
      })),
    };
  }

  async revokeOAuthGrant(
    actorPrincipalId: string,
    familyId: string,
  ): Promise<{ revoked: true; id: string }> {
    const now = Date.now();
    const updated = await this.database.transaction(async (query) => {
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
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.oauth_grant_revoked',
          'success',
          JSON.stringify({ familyId }),
          now,
        ],
      );
      return true;
    });
    if (!updated) throw new NotFoundException('Active OAuth grant not found');
    return { revoked: true, id: familyId };
  }
}
