import {
  McpGatewayHttpError,
  type McpGatewayClient,
} from './client.js';

export const SUPPORTED_PROTOCOL_VERSIONS = [
  '2025-03-26',
  '2024-11-05',
] as const;

export const DEFAULT_PROTOCOL_VERSION = '2025-03-26';

export interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcSuccess {
  jsonrpc: '2.0';
  id: string | number | null;
  result: Record<string, unknown>;
}

export interface JsonRpcErrorResponse {
  jsonrpc: '2.0';
  id: string | number | null;
  error: {
    code: number;
    message: string;
    data?: Record<string, unknown>;
  };
}

export type JsonRpcResponse = JsonRpcSuccess | JsonRpcErrorResponse;

interface PromptDefinition {
  name: string;
  description: string;
  arguments: Array<{
    name: string;
    description: string;
    required: boolean;
  }>;
}

const MCP_PROMPTS: readonly PromptDefinition[] = [
  {
    name: 'security-audit-brief',
    description:
      'Summarize recent authentication anomalies, MFA posture, and revoked sessions/grants for Momken Auth.',
    arguments: [
      {
        name: 'limit',
        description: 'Number of recent audit events to analyze (default 25).',
        required: false,
      },
    ],
  },
  {
    name: 'onboard-oauth-client',
    description:
      'Guide an administrator through registering a secure PKCE or confidential OAuth 2.0 application client.',
    arguments: [
      {
        name: 'appName',
        description: 'Target application display name.',
        required: true,
      },
      {
        name: 'redirectUri',
        description: 'Exact HTTPS callback URI for the application.',
        required: true,
      },
    ],
  },
];

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function errorResponse(
  id: string | number | null,
  code: number,
  message: string,
  data?: Record<string, unknown>,
): JsonRpcErrorResponse {
  return {
    jsonrpc: '2.0',
    id,
    error: data ? { code, message, data } : { code, message },
  };
}

function successResponse(
  id: string | number | null,
  result: Record<string, unknown>,
): JsonRpcSuccess {
  return {
    jsonrpc: '2.0',
    id,
    result,
  };
}

function negotiateProtocolVersion(requested: unknown): string {
  if (
    typeof requested === 'string' &&
    (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(requested)
  ) {
    return requested;
  }
  return DEFAULT_PROTOCOL_VERSION;
}

export async function handleJsonRpcMessage(
  rawMessage: unknown,
  gateway: McpGatewayClient,
  token: string | undefined,
): Promise<{ response: JsonRpcResponse | null; httpStatus: number }> {
  if (!isObjectRecord(rawMessage)) {
    return {
      response: errorResponse(null, -32600, 'Invalid JSON-RPC request object'),
      httpStatus: 400,
    };
  }

  const rawId = rawMessage.id;
  const id: string | number | null =
    typeof rawId === 'string' || typeof rawId === 'number' || rawId === null
      ? rawId
      : null;

  if (rawMessage.jsonrpc !== '2.0' || typeof rawMessage.method !== 'string') {
    return {
      response: errorResponse(id, -32600, 'Invalid JSON-RPC 2.0 envelope'),
      httpStatus: 400,
    };
  }

  const method = rawMessage.method;
  const params = isObjectRecord(rawMessage.params) ? rawMessage.params : {};
  const isNotification = rawMessage.id === undefined;

  if (method === 'notifications/initialized' || method.startsWith('notifications/')) {
    return { response: null, httpStatus: 202 };
  }

  if (method === 'ping') {
    return {
      response: isNotification ? null : successResponse(id, {}),
      httpStatus: isNotification ? 202 : 200,
    };
  }

  if (method === 'initialize') {
    const protocolVersion = negotiateProtocolVersion(params.protocolVersion);
    return {
      response: successResponse(id, {
        protocolVersion,
        capabilities: {
          tools: { listChanged: true },
          resources: { subscribe: false, listChanged: false },
          prompts: { listChanged: false },
        },
        serverInfo: {
          name: 'momken-auth-mcp',
          version: '0.1.0',
        },
        instructions:
          'Momken Auth MCP server exposes governed directory, OAuth 2.0 / OIDC client, signing key, and audit controls.',
      }),
      httpStatus: 200,
    };
  }

  if (method === 'prompts/list') {
    return {
      response: successResponse(id, {
        prompts: MCP_PROMPTS.map((prompt) => ({ ...prompt })),
      }),
      httpStatus: 200,
    };
  }

  if (method === 'prompts/get') {
    const promptName =
      typeof params.name === 'string' ? params.name.trim() : '';
    const args = isObjectRecord(params.arguments) ? params.arguments : {};
    const prompt = MCP_PROMPTS.find((item) => item.name === promptName);
    if (!prompt) {
      return {
        response: errorResponse(id, -32602, `Unknown prompt: ${promptName}`),
        httpStatus: 200,
      };
    }

    if (prompt.name === 'security-audit-brief') {
      const limitValue =
        typeof args.limit === 'string' || typeof args.limit === 'number'
          ? String(args.limit)
          : '25';
      return {
        response: successResponse(id, {
          description: prompt.description,
          messages: [
            {
              role: 'user',
              content: {
                type: 'text',
                text: `Inspect the last ${limitValue} audit events using momken_list_audit_events, check security posture via momken://auth/security-posture, and highlight any failed logins, suspended accounts, or revoked OAuth grants.`,
              },
            },
          ],
        }),
        httpStatus: 200,
      };
    }

    const appName =
      typeof args.appName === 'string' && args.appName.trim().length > 0
        ? args.appName.trim()
        : 'New Application';
    const redirectUri =
      typeof args.redirectUri === 'string' &&
      args.redirectUri.trim().length > 0
        ? args.redirectUri.trim()
        : 'https://app.example.com/callback';
    return {
      response: successResponse(id, {
        description: prompt.description,
        messages: [
          {
            role: 'user',
            content: {
              type: 'text',
              text: `Verify existing clients with momken_list_clients, then register "${appName}" using momken_register_client with exact redirect URI "${redirectUri}", PKCE enabled (public client unless backend secret auth is needed), and minimal scopes including openid.`,
            },
          },
        ],
      }),
      httpStatus: 200,
    };
  }

  try {
    if (method === 'tools/list') {
      const manifest = await gateway.getManifest(token);
      return {
        response: successResponse(id, {
          tools: manifest.tools.map((tool) => ({
            name: tool.name,
            title: tool.title ?? tool.name,
            description: `${tool.description} (Required scope: ${tool.requiredScope})`,
            inputSchema: tool.inputSchema,
            annotations: {
              title: tool.title ?? tool.name,
              readOnlyHint: tool.readOnlyHint,
              destructiveHint: tool.destructiveHint,
              openWorldHint: false,
            },
          })),
        }),
        httpStatus: 200,
      };
    }

    if (method === 'tools/call') {
      const toolName =
        typeof params.name === 'string' ? params.name.trim() : '';
      if (!toolName) {
        return {
          response: errorResponse(id, -32602, 'Tool name is required'),
          httpStatus: 200,
        };
      }
      const toolArgs = isObjectRecord(params.arguments) ? params.arguments : {};
      const outcome = await gateway.callTool(token, toolName, toolArgs);
      return {
        response: successResponse(id, {
          content: [
            {
              type: 'text',
              text: JSON.stringify(outcome.result, null, 2),
            },
          ],
          structuredContent: outcome.result,
          isError: false,
        }),
        httpStatus: 200,
      };
    }

    if (method === 'resources/list') {
      const manifest = await gateway.getManifest(token);
      return {
        response: successResponse(id, {
          resources: manifest.resources.map((resource) => ({
            uri: resource.uri,
            name: resource.name,
            description: resource.description,
            mimeType: resource.mimeType,
          })),
        }),
        httpStatus: 200,
      };
    }

    if (method === 'resources/read') {
      const uri = typeof params.uri === 'string' ? params.uri.trim() : '';
      if (!uri) {
        return {
          response: errorResponse(id, -32602, 'Resource uri is required'),
          httpStatus: 200,
        };
      }
      const resource = await gateway.readResource(token, uri);
      return {
        response: successResponse(id, {
          contents: [
            {
              uri: resource.uri,
              mimeType: resource.mimeType,
              text: resource.contents,
            },
          ],
        }),
        httpStatus: 200,
      };
    }

    return {
      response: errorResponse(id, -32601, `Method not found: ${method}`),
      httpStatus: 200,
    };
  } catch (error) {
    if (error instanceof McpGatewayHttpError) {
      if (error.status === 401) {
        return {
          response: errorResponse(id, -32001, error.message, { status: 401 }),
          httpStatus: 401,
        };
      }
      if (error.status === 403) {
        return {
          response: errorResponse(id, -32003, error.message, { status: 403 }),
          httpStatus: 403,
        };
      }
      if (error.status === 503) {
        return {
          response: errorResponse(id, -32000, error.message, { status: 503 }),
          httpStatus: 503,
        };
      }
      if (method === 'tools/call') {
        return {
          response: successResponse(id, {
            content: [{ type: 'text', text: error.message }],
            isError: true,
          }),
          httpStatus: 200,
        };
      }
      return {
        response: errorResponse(id, -32602, error.message, {
          status: error.status,
        }),
        httpStatus: 200,
      };
    }

    return {
      response: errorResponse(
        id,
        -32603,
        error instanceof Error ? error.message : 'Internal MCP error',
      ),
      httpStatus: 500,
    };
  }
}
