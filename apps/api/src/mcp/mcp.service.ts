import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { AdminService } from '../admin/admin.service.js';
import { resolveDatabaseConfig } from '../database/database.config.js';
import { DatabaseService } from '../database/database.service.js';
import { OAuthService } from '../oidc/oauth.service.js';
import { SigningKeyService } from '../oidc/signing-key.service.js';
import {
  findMcpToolDefinition,
  isValidMcpScope,
  MCP_RESOURCE_CATALOG,
  MCP_SCOPES,
  MCP_TOOL_CATALOG,
  type McpScope,
  type McpToolDefinition,
} from './mcp.catalog.js';

const TOKEN_PREFIX = 'mmcp_';
const DEFAULT_RUNTIME_TIMEOUT_MS = 1500;

export interface McpSettingsRecord {
  enabled: boolean;
  allowAnonymousDiscovery: boolean;
  allowedOrigins: string[];
  updatedAt: Date | null;
  updatedByPrincipalId: string | null;
}

export interface McpToolPolicyRecord extends McpToolDefinition {
  enabled: boolean;
  requiredScope: McpScope;
  updatedAt: Date | null;
}

export interface McpAccessTokenSummary {
  id: string;
  principalId: string;
  principalEmail: string | null;
  principalDisplayName: string | null;
  principalRole: string;
  name: string;
  tokenPrefix: string;
  scopes: McpScope[];
  lastUsedAt: Date | null;
  expiresAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface McpInvocationRecord {
  id: string;
  tokenId: string | null;
  tokenName: string | null;
  principalId: string | null;
  principalEmail: string | null;
  toolName: string;
  outcome: 'success' | 'failure' | 'denied';
  durationMs: number;
  errorMessage: string | null;
  metadata: Record<string, unknown>;
  occurredAt: Date;
}

export interface McpRuntimeHealth {
  online: boolean;
  url: string;
  transport: 'streamable-http';
  protocolVersion: string;
  error: string | null;
}

export interface McpGatewayIdentity {
  tokenId: string;
  principalId: string;
  principalRole: string;
  principalEmail: string | null;
  scopes: McpScope[];
}

function hashToken(rawToken: string): string {
  return createHash('sha256').update(rawToken).digest('hex');
}

function sanitizeOrigin(rawOrigin: string): string {
  const trimmed = rawOrigin.trim();
  if (!trimmed) {
    throw new BadRequestException('Origin cannot be blank');
  }
  if (trimmed.includes('*')) {
    throw new BadRequestException('Wildcard origins are forbidden');
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException(`Invalid origin URL: ${trimmed}`);
  }
  if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
    throw new BadRequestException(
      `Origin must not contain path, query, or hash: ${trimmed}`,
    );
  }
  const isLocalHttp =
    parsed.protocol === 'http:' &&
    (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
  if (parsed.protocol !== 'https:' && !isLocalHttp) {
    throw new BadRequestException(
      `Allowed origins must use HTTPS (or localhost/127.0.0.1 HTTP): ${trimmed}`,
    );
  }
  return parsed.origin;
}

function validateAllowedOrigins(origins: string[]): string[] {
  const normalized = origins
    .map((item) => item.trim())
    .filter((item) => item.length > 0)
    .map(sanitizeOrigin);
  return Array.from(new Set(normalized));
}

function parseJsonStringArray(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];
  } catch {
    return [];
  }
}

function parseMetadata(raw: string | null | undefined): Record<string, unknown> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

function requireNonEmptyString(
  args: Record<string, unknown>,
  field: string,
): string {
  const value = args[field];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestException(`${field} must be a non-empty string`);
  }
  return value.trim();
}

function optionalLimit(args: Record<string, unknown>): number {
  const value = args.limit;
  if (value === undefined) return 50;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new BadRequestException('limit must be an integer between 1 and 100');
  }
  return Math.min(Math.max(1, Math.trunc(value)), 100);
}

function resolveMcpRuntimeBaseUrl(): string {
  const explicit = process.env.MOMKEN_MCP_URL?.trim();
  if (explicit) {
    return explicit.replace(/\/mcp\/?$/, '').replace(/\/$/, '');
  }
  const port = process.env.MOMKEN_MCP_PORT?.trim() || '3002';
  return `http://127.0.0.1:${port}`;
}

@Injectable()
export class McpService {
  constructor(
    private readonly database: DatabaseService,
    private readonly admin: AdminService,
    private readonly oauth: OAuthService,
    private readonly signingKeys: SigningKeyService,
  ) {}

  async getSettings(): Promise<McpSettingsRecord> {
    const rows = await this.database.query<{
      enabled: boolean | number;
      allow_anonymous_discovery: boolean | number;
      allowed_origins_json: string;
      updated_by_principal_id: string | null;
      updated_at: number;
    }>(
      "SELECT enabled, allow_anonymous_discovery, allowed_origins_json, updated_by_principal_id, updated_at FROM mcp_server_settings WHERE id = 'default' LIMIT 1",
    );
    const row = rows.rows[0];
    if (!row) {
      return {
        enabled: true,
        allowAnonymousDiscovery: false,
        allowedOrigins: [],
        updatedAt: null,
        updatedByPrincipalId: null,
      };
    }
    return {
      enabled: Boolean(row.enabled),
      allowAnonymousDiscovery: Boolean(row.allow_anonymous_discovery),
      allowedOrigins: parseJsonStringArray(row.allowed_origins_json),
      updatedAt: new Date(row.updated_at),
      updatedByPrincipalId: row.updated_by_principal_id,
    };
  }

  async updateSettings(
    actorPrincipalId: string,
    input: {
      enabled?: boolean;
      allowAnonymousDiscovery?: boolean;
      allowedOrigins?: string[];
    },
  ): Promise<McpSettingsRecord> {
    const current = await this.getSettings();
    const nextEnabled =
      input.enabled !== undefined ? input.enabled : current.enabled;
    const nextAllowAnonymousDiscovery =
      input.allowAnonymousDiscovery !== undefined
        ? input.allowAnonymousDiscovery
        : current.allowAnonymousDiscovery;
    const nextAllowedOrigins =
      input.allowedOrigins !== undefined
        ? validateAllowedOrigins(input.allowedOrigins)
        : current.allowedOrigins;
    const now = Date.now();

    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO mcp_server_settings (id, enabled, allow_anonymous_discovery, allowed_origins_json, updated_by_principal_id, updated_at)
         VALUES ('default', ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           enabled = EXCLUDED.enabled,
           allow_anonymous_discovery = EXCLUDED.allow_anonymous_discovery,
           allowed_origins_json = EXCLUDED.allowed_origins_json,
           updated_by_principal_id = EXCLUDED.updated_by_principal_id,
           updated_at = EXCLUDED.updated_at`,
        [
          nextEnabled,
          nextAllowAnonymousDiscovery,
          JSON.stringify(nextAllowedOrigins),
          actorPrincipalId,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.mcp_settings_updated',
          'success',
          JSON.stringify({
            enabled: nextEnabled,
            allowAnonymousDiscovery: nextAllowAnonymousDiscovery,
            allowedOriginsCount: nextAllowedOrigins.length,
          }),
          now,
        ],
      );
    });

    return {
      enabled: nextEnabled,
      allowAnonymousDiscovery: nextAllowAnonymousDiscovery,
      allowedOrigins: nextAllowedOrigins,
      updatedAt: new Date(now),
      updatedByPrincipalId: actorPrincipalId,
    };
  }

  async listToolPolicies(): Promise<McpToolPolicyRecord[]> {
    const rows = await this.database.query<{
      name: string;
      enabled: boolean | number;
      required_scope: string;
      updated_at: number;
    }>('SELECT name, enabled, required_scope, updated_at FROM mcp_tools');

    const byName = new Map(rows.rows.map((row) => [row.name, row]));

    return MCP_TOOL_CATALOG.map((definition) => {
      const override = byName.get(definition.name);
      const requiredScope =
        override && isValidMcpScope(override.required_scope)
          ? override.required_scope
          : definition.defaultScope;
      return {
        ...definition,
        enabled: override ? Boolean(override.enabled) : true,
        requiredScope,
        updatedAt: override ? new Date(override.updated_at) : null,
      };
    });
  }

  async updateToolPolicy(
    actorPrincipalId: string,
    toolName: string,
    input: { enabled?: boolean; requiredScope?: McpScope },
  ): Promise<McpToolPolicyRecord> {
    const definition = findMcpToolDefinition(toolName);
    if (!definition) {
      throw new NotFoundException(`Unknown MCP tool: ${toolName}`);
    }

    const existingList = await this.listToolPolicies();
    const existing = existingList.find((item) => item.name === toolName);
    if (!existing) {
      throw new NotFoundException(`Unknown MCP tool: ${toolName}`);
    }

    const nextEnabled =
      input.enabled !== undefined ? input.enabled : existing.enabled;
    const nextRequiredScope =
      input.requiredScope !== undefined
        ? input.requiredScope
        : existing.requiredScope;

    if (!definition.readOnlyHint && nextRequiredScope === 'mcp:read') {
      throw new BadRequestException(
        'Mutating MCP tools cannot be downgraded to mcp:read scope',
      );
    }

    const now = Date.now();
    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO mcp_tools (name, enabled, required_scope, updated_by_principal_id, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (name) DO UPDATE SET
           enabled = EXCLUDED.enabled,
           required_scope = EXCLUDED.required_scope,
           updated_by_principal_id = EXCLUDED.updated_by_principal_id,
           updated_at = EXCLUDED.updated_at`,
        [toolName, nextEnabled, nextRequiredScope, actorPrincipalId, now],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.mcp_tool_updated',
          'success',
          JSON.stringify({
            toolName,
            enabled: nextEnabled,
            requiredScope: nextRequiredScope,
          }),
          now,
        ],
      );
    });

    return {
      ...definition,
      enabled: nextEnabled,
      requiredScope: nextRequiredScope,
      updatedAt: new Date(now),
    };
  }

  async listTokens(): Promise<McpAccessTokenSummary[]> {
    const rows = await this.database.query<{
      id: string;
      principal_id: string;
      principal_email: string | null;
      principal_display_name: string | null;
      principal_role: string;
      name: string;
      token_prefix: string;
      scopes_json: string;
      last_used_at: number | null;
      expires_at: number | null;
      revoked_at: number | null;
      created_at: number;
    }>(
      `SELECT t.id, t.principal_id, e.email AS principal_email, p.display_name AS principal_display_name,
              p.role AS principal_role, t.name, t.token_prefix, t.scopes_json,
              t.last_used_at, t.expires_at, t.revoked_at, t.created_at
       FROM mcp_access_tokens t
       INNER JOIN principals p ON p.id = t.principal_id
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       ORDER BY t.created_at DESC
       LIMIT 100`,
    );

    return rows.rows.map((row) => ({
      id: row.id,
      principalId: row.principal_id,
      principalEmail: row.principal_email,
      principalDisplayName: row.principal_display_name,
      principalRole: row.principal_role,
      name: row.name,
      tokenPrefix: row.token_prefix,
      scopes: parseJsonStringArray(row.scopes_json).filter(isValidMcpScope),
      lastUsedAt: row.last_used_at !== null ? new Date(row.last_used_at) : null,
      expiresAt: row.expires_at !== null ? new Date(row.expires_at) : null,
      revokedAt: row.revoked_at !== null ? new Date(row.revoked_at) : null,
      createdAt: new Date(row.created_at),
    }));
  }

  async createToken(
    actorPrincipalId: string,
    input: {
      name: string;
      principalId?: string;
      scopes: McpScope[];
      expiresInDays?: number;
    },
  ): Promise<{
    id: string;
    token: string;
    tokenPrefix: string;
    name: string;
    principalId: string;
    scopes: McpScope[];
    expiresAt: Date | null;
    createdAt: Date;
  }> {
    const trimmedName = input.name.trim();
    if (!trimmedName) {
      throw new BadRequestException('Token name is required');
    }

    const uniqueScopes = Array.from(new Set(input.scopes)).filter(
      isValidMcpScope,
    );
    if (uniqueScopes.length === 0) {
      throw new BadRequestException('At least one valid MCP scope is required');
    }

    const targetPrincipalId = input.principalId?.trim() || actorPrincipalId;
    const principalRows = await this.database.query<{
      id: string;
      role: string;
      status: string;
    }>('SELECT id, role, status FROM principals WHERE id = ? LIMIT 1', [
      targetPrincipalId,
    ]);
    const owner = principalRows.rows[0];
    if (!owner) {
      throw new NotFoundException('Target principal not found');
    }
    if (owner.status !== 'active') {
      throw new BadRequestException(
        'Cannot issue MCP access tokens for a suspended principal',
      );
    }

    const requiresAdminOwner = uniqueScopes.some(
      (scope) => scope !== 'mcp:read',
    );
    if (requiresAdminOwner && owner.role !== 'admin') {
      throw new BadRequestException(
        'Non-administrator principals can only be issued mcp:read MCP tokens',
      );
    }

    const rawSecret = `${TOKEN_PREFIX}${randomBytes(32).toString('base64url')}`;
    const tokenPrefix = rawSecret.slice(0, 12);
    const tokenHash = hashToken(rawSecret);
    const tokenId = randomUUID();
    const now = Date.now();
    const expiresAt =
      input.expiresInDays !== undefined
        ? now + input.expiresInDays * 24 * 60 * 60 * 1000
        : null;

    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO mcp_access_tokens (id, principal_id, name, token_prefix, token_hash, scopes_json, last_used_at, expires_at, revoked_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL, ?)`,
        [
          tokenId,
          targetPrincipalId,
          trimmedName,
          tokenPrefix,
          tokenHash,
          JSON.stringify(uniqueScopes),
          expiresAt,
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.mcp_token_created',
          'success',
          JSON.stringify({
            tokenId,
            targetPrincipalId,
            tokenPrefix,
            scopes: uniqueScopes,
            expiresAt,
          }),
          now,
        ],
      );
    });

    return {
      id: tokenId,
      token: rawSecret,
      tokenPrefix,
      name: trimmedName,
      principalId: targetPrincipalId,
      scopes: uniqueScopes,
      expiresAt: expiresAt !== null ? new Date(expiresAt) : null,
      createdAt: new Date(now),
    };
  }

  async revokeToken(
    actorPrincipalId: string,
    tokenId: string,
  ): Promise<{ revoked: true; id: string }> {
    const now = Date.now();
    const revoked = await this.database.transaction(async (query) => {
      const result = await query(
        'UPDATE mcp_access_tokens SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL',
        [now, tokenId],
      );
      if (result.rowCount !== 1) return false;
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          actorPrincipalId,
          'admin.mcp_token_revoked',
          'success',
          JSON.stringify({ tokenId }),
          now,
        ],
      );
      return true;
    });

    if (!revoked) {
      throw new NotFoundException('Active MCP access token not found');
    }
    return { revoked: true, id: tokenId };
  }

  async listInvocations(limit = 50): Promise<McpInvocationRecord[]> {
    const safeLimit = Math.min(Math.max(1, Math.trunc(limit)), 100);
    const rows = await this.database.query<{
      id: string;
      token_id: string | null;
      token_name: string | null;
      principal_id: string | null;
      principal_email: string | null;
      tool_name: string;
      outcome: string;
      duration_ms: number;
      error_message: string | null;
      metadata_json: string | null;
      occurred_at: number;
    }>(
      `SELECT i.id, i.token_id, t.name AS token_name, i.principal_id,
              e.email AS principal_email, i.tool_name, i.outcome, i.duration_ms,
              i.error_message, i.metadata_json, i.occurred_at
       FROM mcp_invocations i
       LEFT JOIN mcp_access_tokens t ON t.id = i.token_id
       LEFT JOIN email_addresses e ON e.principal_id = i.principal_id
       ORDER BY i.occurred_at DESC
       LIMIT ?`,
      [safeLimit],
    );

    return rows.rows.map((row) => ({
      id: row.id,
      tokenId: row.token_id,
      tokenName: row.token_name,
      principalId: row.principal_id,
      principalEmail: row.principal_email,
      toolName: row.tool_name,
      outcome:
        row.outcome === 'failure' || row.outcome === 'denied'
          ? row.outcome
          : 'success',
      durationMs: Number(row.duration_ms),
      errorMessage: row.error_message,
      metadata: parseMetadata(row.metadata_json),
      occurredAt: new Date(row.occurred_at),
    }));
  }

  async probeRuntimeHealth(): Promise<McpRuntimeHealth> {
    const baseUrl = resolveMcpRuntimeBaseUrl();
    const healthUrl = `${baseUrl}/health`;
    const mcpUrl = `${baseUrl}/mcp`;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, DEFAULT_RUNTIME_TIMEOUT_MS);

    try {
      const response = await fetch(healthUrl, {
        method: 'GET',
        signal: controller.signal,
      });
      if (!response.ok) {
        return {
          online: false,
          url: mcpUrl,
          transport: 'streamable-http',
          protocolVersion: '2025-03-26',
          error: `Health probe returned status ${response.status}`,
        };
      }
      const payload = (await response.json().catch(() => null)) as {
        protocolVersion?: string;
      } | null;
      return {
        online: true,
        url: mcpUrl,
        transport: 'streamable-http',
        protocolVersion: payload?.protocolVersion ?? '2025-03-26',
        error: null,
      };
    } catch (error) {
      return {
        online: false,
        url: mcpUrl,
        transport: 'streamable-http',
        protocolVersion: '2025-03-26',
        error:
          error instanceof Error
            ? error.message
            : 'MCP runtime unreachable',
      };
    } finally {
      clearTimeout(timeout);
    }
  }

  async getAdminOverview(): Promise<{
    settings: McpSettingsRecord;
    runtime: McpRuntimeHealth;
    availableScopes: readonly McpScope[];
    tools: McpToolPolicyRecord[];
    resources: typeof MCP_RESOURCE_CATALOG;
    tokens: McpAccessTokenSummary[];
    invocations: McpInvocationRecord[];
  }> {
    const [settings, runtime, tools, tokens, invocations] = await Promise.all([
      this.getSettings(),
      this.probeRuntimeHealth(),
      this.listToolPolicies(),
      this.listTokens(),
      this.listInvocations(50),
    ]);

    return {
      settings,
      runtime,
      availableScopes: MCP_SCOPES,
      tools,
      resources: MCP_RESOURCE_CATALOG,
      tokens,
      invocations,
    };
  }

  async authenticateGatewayBearer(
    authorizationHeader: string | undefined,
    options?: { allowAnonymousDiscovery?: boolean },
  ): Promise<McpGatewayIdentity | null> {
    const settings = await this.getSettings();
    if (!settings.enabled) {
      throw new ServiceUnavailableException(
        'Momken Auth MCP server is currently disabled by administrator policy',
      );
    }

    const token = authorizationHeader?.startsWith('Bearer ')
      ? authorizationHeader.slice(7).trim()
      : '';

    if (!token) {
      if (options?.allowAnonymousDiscovery && settings.allowAnonymousDiscovery) {
        return null;
      }
      throw new UnauthorizedException('Bearer MCP access token is required');
    }

    if (!token.startsWith(TOKEN_PREFIX)) {
      throw new UnauthorizedException('Invalid MCP access token format');
    }

    const tokenHash = hashToken(token);
    const now = Date.now();
    const rows = await this.database.query<{
      id: string;
      principal_id: string;
      scopes_json: string;
      expires_at: number | null;
      revoked_at: number | null;
      principal_role: string;
      principal_status: string;
      principal_email: string | null;
    }>(
      `SELECT t.id, t.principal_id, t.scopes_json, t.expires_at, t.revoked_at,
              p.role AS principal_role, p.status AS principal_status, e.email AS principal_email
       FROM mcp_access_tokens t
       INNER JOIN principals p ON p.id = t.principal_id
       LEFT JOIN email_addresses e ON e.principal_id = p.id
       WHERE t.token_hash = ? LIMIT 1`,
      [tokenHash],
    );
    const record = rows.rows[0];
    if (!record) {
      throw new UnauthorizedException('Invalid MCP access token');
    }
    if (record.revoked_at !== null) {
      throw new UnauthorizedException('MCP access token has been revoked');
    }
    if (record.expires_at !== null && record.expires_at <= now) {
      throw new UnauthorizedException('MCP access token has expired');
    }
    if (record.principal_status !== 'active') {
      throw new ForbiddenException('Token owner account is suspended');
    }

    await this.database.query(
      'UPDATE mcp_access_tokens SET last_used_at = ? WHERE id = ?',
      [now, record.id],
    );

    const scopes = parseJsonStringArray(record.scopes_json).filter(
      isValidMcpScope,
    );

    return {
      tokenId: record.id,
      principalId: record.principal_id,
      principalRole: record.principal_role,
      principalEmail: record.principal_email,
      scopes,
    };
  }

  async getGatewayManifest(identity: McpGatewayIdentity | null): Promise<{
    settings: McpSettingsRecord;
    tools: McpToolPolicyRecord[];
    resources: typeof MCP_RESOURCE_CATALOG;
  }> {
    const [settings, allTools] = await Promise.all([
      this.getSettings(),
      this.listToolPolicies(),
    ]);

    const visibleTools = allTools.filter((tool) => {
      if (!tool.enabled) return false;
      if (!identity) return settings.allowAnonymousDiscovery;
      return this.hasScope(identity.scopes, tool.requiredScope);
    });

    const visibleResources = MCP_RESOURCE_CATALOG.filter((resource) => {
      if (!identity) return settings.allowAnonymousDiscovery;
      return this.hasScope(identity.scopes, resource.requiredScope);
    });

    return {
      settings,
      tools: visibleTools,
      resources: visibleResources,
    };
  }

  async readGatewayResource(
    identity: McpGatewayIdentity,
    uri: string,
  ): Promise<{
    uri: string;
    mimeType: string;
    contents: string;
  }> {
    const resource = MCP_RESOURCE_CATALOG.find((item) => item.uri === uri);
    if (!resource) {
      throw new NotFoundException(`Unknown MCP resource: ${uri}`);
    }
    if (!this.hasScope(identity.scopes, resource.requiredScope)) {
      throw new ForbiddenException(
        `Missing required MCP scope: ${resource.requiredScope}`,
      );
    }

    if (uri === 'momken://auth/discovery') {
      return {
        uri,
        mimeType: resource.mimeType,
        contents: JSON.stringify(this.oauth.getDiscoveryMetadata(), null, 2),
      };
    }

    if (uri === 'momken://auth/jwks') {
      const jwks = await this.signingKeys.getJwks();
      return {
        uri,
        mimeType: resource.mimeType,
        contents: JSON.stringify(jwks, null, 2),
      };
    }

    const [securityPolicy, mcpSettings] = await Promise.all([
      this.admin.getSecurityPolicy(),
      this.getSettings(),
      this.database.query('SELECT 1'),
    ]);
    const dbConfig = resolveDatabaseConfig(process.env);
    const rawKey = process.env.AUTH_ENCRYPTION_KEY?.trim();
    const encryptionKeyConfigured = rawKey
      ? Buffer.from(rawKey, 'base64').length === 32
      : false;
    return {
      uri,
      mimeType: resource.mimeType,
      contents: JSON.stringify(
        {
          readiness: {
            status: 'ready',
            database: 'connected',
            dialect: dbConfig.dialect,
            encryptionKeyConfigured,
          },
          securityPolicy,
          mcpSettings,
        },
        null,
        2,
      ),
    };
  }

  async executeGatewayTool(
    identity: McpGatewayIdentity,
    toolName: string,
    rawArgs: Record<string, unknown> | undefined,
  ): Promise<Record<string, unknown>> {
    const startedAt = Date.now();
    const args = rawArgs ?? {};
    const toolPolicies = await this.listToolPolicies();
    const tool = toolPolicies.find((item) => item.name === toolName);
    if (!tool) {
      await this.recordInvocation({
        tokenId: identity.tokenId,
        principalId: identity.principalId,
        toolName,
        outcome: 'denied',
        durationMs: Date.now() - startedAt,
        errorMessage: `Unknown MCP tool: ${toolName}`,
        metadata: { via: 'gateway' },
      });
      throw new NotFoundException(`Unknown MCP tool: ${toolName}`);
    }

    if (!tool.enabled) {
      await this.recordInvocation({
        tokenId: identity.tokenId,
        principalId: identity.principalId,
        toolName,
        outcome: 'denied',
        durationMs: Date.now() - startedAt,
        errorMessage: `MCP tool ${toolName} is disabled by administrator policy`,
        metadata: { via: 'gateway' },
      });
      throw new ForbiddenException(
        `MCP tool ${toolName} is disabled by administrator policy`,
      );
    }

    if (!this.hasScope(identity.scopes, tool.requiredScope)) {
      await this.recordInvocation({
        tokenId: identity.tokenId,
        principalId: identity.principalId,
        toolName,
        outcome: 'denied',
        durationMs: Date.now() - startedAt,
        errorMessage: `Missing required scope: ${tool.requiredScope}`,
        metadata: { via: 'gateway', requiredScope: tool.requiredScope },
      });
      throw new ForbiddenException(
        `Missing required MCP scope: ${tool.requiredScope}`,
      );
    }

    if (!tool.readOnlyHint && identity.principalRole !== 'admin') {
      await this.recordInvocation({
        tokenId: identity.tokenId,
        principalId: identity.principalId,
        toolName,
        outcome: 'denied',
        durationMs: Date.now() - startedAt,
        errorMessage:
          'Mutating MCP tools require an administrator-owned token',
        metadata: { via: 'gateway' },
      });
      throw new ForbiddenException(
        'Mutating MCP tools require an administrator-owned token',
      );
    }

    try {
      const result = await this.dispatchTool(
        identity.principalId,
        toolName,
        args,
      );
      await this.recordInvocation({
        tokenId: identity.tokenId,
        principalId: identity.principalId,
        toolName,
        outcome: 'success',
        durationMs: Date.now() - startedAt,
        errorMessage: null,
        metadata: { via: 'gateway', argKeys: Object.keys(args) },
      });
      return result;
    } catch (error) {
      await this.recordInvocation({
        tokenId: identity.tokenId,
        principalId: identity.principalId,
        toolName,
        outcome: 'failure',
        durationMs: Date.now() - startedAt,
        errorMessage:
          error instanceof Error ? error.message : 'MCP tool execution failed',
        metadata: { via: 'gateway', argKeys: Object.keys(args) },
      });
      throw error;
    }
  }

  async executeToolAsAdmin(
    actorPrincipalId: string,
    toolName: string,
    rawArgs: Record<string, unknown> | undefined,
  ): Promise<{
    toolName: string;
    durationMs: number;
    result: Record<string, unknown>;
  }> {
    const startedAt = Date.now();
    const args = rawArgs ?? {};
    const tool = (await this.listToolPolicies()).find(
      (item) => item.name === toolName,
    );
    if (!tool) {
      throw new NotFoundException(`Unknown MCP tool: ${toolName}`);
    }
    if (!tool.enabled) {
      throw new ForbiddenException(
        `MCP tool ${toolName} is disabled by administrator policy`,
      );
    }

    try {
      const result = await this.dispatchTool(actorPrincipalId, toolName, args);
      const durationMs = Date.now() - startedAt;
      await this.recordInvocation({
        tokenId: null,
        principalId: actorPrincipalId,
        toolName,
        outcome: 'success',
        durationMs,
        errorMessage: null,
        metadata: { via: 'admin-console', argKeys: Object.keys(args) },
      });
      return { toolName, durationMs, result };
    } catch (error) {
      await this.recordInvocation({
        tokenId: null,
        principalId: actorPrincipalId,
        toolName,
        outcome: 'failure',
        durationMs: Date.now() - startedAt,
        errorMessage:
          error instanceof Error ? error.message : 'MCP tool execution failed',
        metadata: { via: 'admin-console', argKeys: Object.keys(args) },
      });
      throw error;
    }
  }

  private hasScope(
    grantedScopes: readonly McpScope[],
    requiredScope: McpScope,
  ): boolean {
    if (grantedScopes.includes('mcp:admin')) return true;
    return grantedScopes.includes(requiredScope);
  }

  private async dispatchTool(
    actorPrincipalId: string,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<Record<string, unknown>> {
    switch (toolName) {
      case 'momken_list_principals':
        return this.admin.listPrincipals(optionalLimit(args));

      case 'momken_get_principal':
        return this.admin.getPrincipalDetail(
          requireNonEmptyString(args, 'principalId'),
        );

      case 'momken_update_principal_status': {
        const principalId = requireNonEmptyString(args, 'principalId');
        const status = args.status;
        if (status !== 'active' && status !== 'suspended') {
          throw new BadRequestException(
            "status must be either 'active' or 'suspended'",
          );
        }
        return this.admin.updatePrincipalStatus(
          actorPrincipalId,
          principalId,
          status,
        );
      }

      case 'momken_revoke_principal_sessions':
        return this.admin.revokePrincipalSessions(
          actorPrincipalId,
          requireNonEmptyString(args, 'principalId'),
        );

      case 'momken_list_clients':
        return this.admin.listClients();

      case 'momken_register_client': {
        const name = requireNonEmptyString(args, 'name');
        const clientType = args.clientType;
        if (clientType !== 'public' && clientType !== 'confidential') {
          throw new BadRequestException(
            "clientType must be either 'public' or 'confidential'",
          );
        }
        const redirectUrisRaw = args.redirectUris;
        const redirectUris = Array.isArray(redirectUrisRaw)
          ? redirectUrisRaw.filter(
              (item): item is string => typeof item === 'string',
            )
          : [];
        const postLogoutRedirectUrisRaw = args.postLogoutRedirectUris;
        const postLogoutRedirectUris = Array.isArray(postLogoutRedirectUrisRaw)
          ? postLogoutRedirectUrisRaw.filter(
              (item): item is string => typeof item === 'string',
            )
          : undefined;
        const grantTypesRaw = args.grantTypes;
        const grantTypes = Array.isArray(grantTypesRaw)
          ? grantTypesRaw.filter(
              (
                item,
              ): item is
                | 'authorization_code'
                | 'refresh_token'
                | 'client_credentials' =>
                item === 'authorization_code' ||
                item === 'refresh_token' ||
                item === 'client_credentials',
            )
          : undefined;
        const allowedScopesRaw = args.allowedScopes;
        const allowedScopes = Array.isArray(allowedScopesRaw)
          ? allowedScopesRaw.filter(
              (item): item is string => typeof item === 'string',
            )
          : undefined;
        const consentPolicyRaw = args.consentPolicy;
        const consentPolicy =
          consentPolicyRaw === 'always' ||
          consentPolicyRaw === 'remember' ||
          consentPolicyRaw === 'first_party'
            ? consentPolicyRaw
            : undefined;
        const created = await this.admin.createClient(actorPrincipalId, {
          name,
          clientType,
          redirectUris,
          postLogoutRedirectUris,
          grantTypes,
          allowedScopes,
          consentPolicy,
        });
        // Never leak a freshly generated confidential client secret through an LLM tool response.
        return {
          clientId: created.clientId,
          name: created.name,
          clientType: created.clientType,
          grantTypes: created.grantTypes,
          redirectUris: created.redirectUris,
          postLogoutRedirectUris: created.postLogoutRedirectUris,
          allowedScopes: created.allowedScopes,
          consentPolicy: created.consentPolicy,
          secretIssued: Boolean(created.clientSecret),
        };
      }

      case 'momken_list_signing_keys':
        return this.admin.listSigningKeys();

      case 'momken_list_audit_events':
        return this.admin.listAuditEvents(optionalLimit(args));

      case 'momken_list_oauth_grants':
        return this.admin.listOAuthGrants(optionalLimit(args));

      case 'momken_revoke_oauth_grant':
        return this.admin.revokeOAuthGrant(
          actorPrincipalId,
          requireNonEmptyString(args, 'familyId'),
        );

      default:
        throw new NotFoundException(`Unknown MCP tool: ${toolName}`);
    }
  }

  private async recordInvocation(input: {
    tokenId: string | null;
    principalId: string | null;
    toolName: string;
    outcome: 'success' | 'failure' | 'denied';
    durationMs: number;
    errorMessage: string | null;
    metadata: Record<string, unknown>;
  }): Promise<void> {
    const now = Date.now();
    await this.database.transaction(async (query) => {
      await query(
        `INSERT INTO mcp_invocations (id, token_id, principal_id, tool_name, outcome, duration_ms, error_message, metadata_json, occurred_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          randomUUID(),
          input.tokenId,
          input.principalId,
          input.toolName,
          input.outcome,
          Math.max(0, Math.trunc(input.durationMs)),
          input.errorMessage,
          JSON.stringify(input.metadata),
          now,
        ],
      );
      await query(
        'INSERT INTO audit_events (id, actor_principal_id, event_type, outcome, correlation_id, metadata_json, occurred_at) VALUES (?, ?, ?, ?, NULL, ?, ?)',
        [
          randomUUID(),
          input.principalId,
          'mcp.tool_invoked',
          input.outcome === 'success' ? 'success' : 'failure',
          JSON.stringify({
            toolName: input.toolName,
            tokenId: input.tokenId,
            outcome: input.outcome,
          }),
          now,
        ],
      );
    });
  }
}
