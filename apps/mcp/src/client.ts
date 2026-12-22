export interface McpToolSpec {
  name: string;
  title?: string;
  description: string;
  inputSchema: Record<string, unknown>;
  readOnlyHint: boolean;
  destructiveHint: boolean;
  requiredScope: string;
  enabled: boolean;
}

export interface McpResourceSpec {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  requiredScope: string;
}

export interface McpGatewayManifest {
  settings: {
    enabled: boolean;
    allowAnonymousDiscovery: boolean;
    allowedOrigins: string[];
  };
  tools: McpToolSpec[];
  resources: McpResourceSpec[];
}

export interface McpGatewayResourceContent {
  uri: string;
  mimeType: string;
  contents: string;
}

export interface McpGatewayClient {
  getManifest(token?: string): Promise<McpGatewayManifest>;
  callTool(
    token: string | undefined,
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<{ toolName: string; result: Record<string, unknown> }>;
  readResource(
    token: string | undefined,
    uri: string,
  ): Promise<McpGatewayResourceContent>;
}

export class McpGatewayHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'McpGatewayHttpError';
    this.status = status;
  }
}

function extractGatewayErrorMessage(payload: unknown, status: number): string {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>;
    if (Array.isArray(record.message) && record.message.length > 0) {
      return record.message.map(String).join(', ');
    }
    if (typeof record.message === 'string' && record.message.trim().length > 0) {
      return record.message;
    }
    if (typeof record.error === 'string' && record.error.trim().length > 0) {
      return record.error;
    }
  }
  return `Momken Auth API returned status ${status}`;
}

export function createHttpGatewayClient(apiBaseUrl: string): McpGatewayClient {
  const normalizedBase = apiBaseUrl.replace(/\/$/, '');

  async function requestJson<T>(
    path: string,
    options: {
      method?: 'GET' | 'POST';
      token?: string;
      body?: Record<string, unknown>;
    } = {},
  ): Promise<T> {
    const headers: Record<string, string> = {
      accept: 'application/json',
    };
    if (options.token) {
      headers.authorization = `Bearer ${options.token}`;
    }
    if (options.body !== undefined) {
      headers['content-type'] = 'application/json';
    }

    const response = await fetch(`${normalizedBase}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    const payload = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
      throw new McpGatewayHttpError(
        extractGatewayErrorMessage(payload, response.status),
        response.status,
      );
    }

    return payload as T;
  }

  return {
    getManifest(token?: string): Promise<McpGatewayManifest> {
      return requestJson<McpGatewayManifest>('/v1/mcp/gateway/manifest', {
        method: 'GET',
        token,
      });
    },

    callTool(
      token: string | undefined,
      toolName: string,
      args: Record<string, unknown>,
    ): Promise<{ toolName: string; result: Record<string, unknown> }> {
      return requestJson<{ toolName: string; result: Record<string, unknown> }>(
        `/v1/mcp/gateway/tools/${encodeURIComponent(toolName)}`,
        {
          method: 'POST',
          token,
          body: { arguments: args },
        },
      );
    },

    readResource(
      token: string | undefined,
      uri: string,
    ): Promise<McpGatewayResourceContent> {
      const search = new URLSearchParams({ uri });
      return requestJson<McpGatewayResourceContent>(
        `/v1/mcp/gateway/resources?${search.toString()}`,
        {
          method: 'GET',
          token,
        },
      );
    },
  };
}
