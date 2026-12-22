export const MCP_SCOPES = [
  'mcp:read',
  'mcp:principals',
  'mcp:clients',
  'mcp:audit',
  'mcp:admin',
] as const;

export type McpScope = (typeof MCP_SCOPES)[number];

export interface McpToolDefinition {
  name: string;
  title: string;
  description: string;
  category: 'principals' | 'clients' | 'security' | 'audit' | 'grants';
  defaultScope: McpScope;
  readOnlyHint: boolean;
  destructiveHint: boolean;
  inputSchema: Record<string, unknown>;
}

export interface McpResourceDefinition {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  requiredScope: McpScope;
}

export const MCP_TOOL_CATALOG: readonly McpToolDefinition[] = [
  {
    name: 'momken_list_principals',
    title: 'List Directory Principals',
    description:
      'List user and administrator principals in the Momken Auth directory with status and email verification state.',
    category: 'principals',
    defaultScope: 'mcp:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Maximum number of principals to return (default 50).',
        },
      },
    },
  },
  {
    name: 'momken_get_principal',
    title: 'Inspect Principal',
    description:
      'Inspect a specific principal including MFA enrollment, passkeys, active sessions, OAuth grants, and recent audit events.',
    category: 'principals',
    defaultScope: 'mcp:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['principalId'],
      properties: {
        principalId: {
          type: 'string',
          minLength: 1,
          description: 'UUID of the principal to inspect.',
        },
      },
    },
  },
  {
    name: 'momken_update_principal_status',
    title: 'Update Principal Status',
    description:
      'Suspend or reactivate a principal account. Suspending immediately revokes all active authentication sessions.',
    category: 'principals',
    defaultScope: 'mcp:principals',
    readOnlyHint: false,
    destructiveHint: true,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['principalId', 'status'],
      properties: {
        principalId: {
          type: 'string',
          minLength: 1,
          description: 'Target principal UUID.',
        },
        status: {
          type: 'string',
          enum: ['active', 'suspended'],
          description: 'Target lifecycle status.',
        },
      },
    },
  },
  {
    name: 'momken_revoke_principal_sessions',
    title: 'Revoke Principal Sessions',
    description:
      'Immediately revoke all active authentication sessions for a target principal.',
    category: 'principals',
    defaultScope: 'mcp:principals',
    readOnlyHint: false,
    destructiveHint: true,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['principalId'],
      properties: {
        principalId: {
          type: 'string',
          minLength: 1,
          description: 'Target principal UUID.',
        },
      },
    },
  },
  {
    name: 'momken_list_clients',
    title: 'List OAuth Clients',
    description:
      'List registered OAuth 2.0 / OIDC application clients, redirect URIs, allowed scopes, and consent policies.',
    category: 'clients',
    defaultScope: 'mcp:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: 'momken_register_client',
    title: 'Register OAuth Client',
    description:
      'Register a new public PKCE or confidential OAuth 2.0 / OIDC / M2M client application with exact redirect URIs and grant types.',
    category: 'clients',
    defaultScope: 'mcp:clients',
    readOnlyHint: false,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'clientType'],
      properties: {
        name: {
          type: 'string',
          minLength: 1,
          maxLength: 120,
          description: 'Application display name.',
        },
        clientType: {
          type: 'string',
          enum: ['public', 'confidential'],
          description: 'OAuth client authentication profile.',
        },
        grantTypes: {
          type: 'array',
          minItems: 1,
          maxItems: 3,
          items: {
            type: 'string',
            enum: ['authorization_code', 'refresh_token', 'client_credentials'],
          },
          description: 'Allowed OAuth grant types.',
        },
        consentPolicy: {
          type: 'string',
          enum: ['always', 'remember', 'first_party'],
          description: 'Consent screen prompt policy.',
        },
        redirectUris: {
          type: 'array',
          minItems: 0,
          maxItems: 20,
          items: { type: 'string' },
          description: 'Allowlisted exact redirect URIs (no wildcards).',
        },
        postLogoutRedirectUris: {
          type: 'array',
          minItems: 0,
          maxItems: 20,
          items: { type: 'string' },
          description: 'Allowlisted exact post-logout redirect URIs.',
        },
        allowedScopes: {
          type: 'array',
          items: { type: 'string' },
          description: 'Allowed OIDC and custom API scopes.',
        },
      },
    },
  },
  {
    name: 'momken_list_signing_keys',
    title: 'List Signing Keys',
    description:
      'List RS256 OIDC signing key metadata (active, retiring, and revoked kids).',
    category: 'security',
    defaultScope: 'mcp:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {},
    },
  },
  {
    name: 'momken_list_audit_events',
    title: 'List Audit Events',
    description:
      'Query recent authentication, MFA, OAuth grant, and administrative audit events.',
    category: 'audit',
    defaultScope: 'mcp:audit',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Maximum number of audit events to return (default 50).',
        },
      },
    },
  },
  {
    name: 'momken_list_oauth_grants',
    title: 'List Active OAuth Grants',
    description:
      'List active and revoked OAuth refresh/access token grant families across registered clients.',
    category: 'grants',
    defaultScope: 'mcp:read',
    readOnlyHint: true,
    destructiveHint: false,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 100,
          description: 'Maximum number of grants to return (default 50).',
        },
      },
    },
  },
  {
    name: 'momken_revoke_oauth_grant',
    title: 'Revoke OAuth Grant',
    description:
      'Revoke an active OAuth grant family and invalidate all issued access and refresh tokens immediately.',
    category: 'grants',
    defaultScope: 'mcp:admin',
    readOnlyHint: false,
    destructiveHint: true,
    inputSchema: {
      type: 'object',
      additionalProperties: false,
      required: ['familyId'],
      properties: {
        familyId: {
          type: 'string',
          minLength: 1,
          description: 'OAuth token family UUID to revoke.',
        },
      },
    },
  },
] as const;

export const MCP_RESOURCE_CATALOG: readonly McpResourceDefinition[] = [
  {
    uri: 'momken://auth/discovery',
    name: 'OIDC Discovery Metadata',
    description:
      'Live OpenID Connect authorization server discovery document.',
    mimeType: 'application/json',
    requiredScope: 'mcp:read',
  },
  {
    uri: 'momken://auth/jwks',
    name: 'Published JWKS Document',
    description:
      'Active and retiring RS256 public verification keys published at /.well-known/jwks.json.',
    mimeType: 'application/jwk-set+json',
    requiredScope: 'mcp:read',
  },
  {
    uri: 'momken://auth/security-posture',
    name: 'Identity Security Posture',
    description:
      'Current administrator strong-auth enforcement policy, MCP governance settings, and runtime readiness summary.',
    mimeType: 'application/json',
    requiredScope: 'mcp:read',
  },
] as const;

export function isValidMcpScope(value: string): value is McpScope {
  return (MCP_SCOPES as readonly string[]).includes(value);
}

export function findMcpToolDefinition(
  toolName: string,
): McpToolDefinition | undefined {
  return MCP_TOOL_CATALOG.find((tool) => tool.name === toolName);
}
