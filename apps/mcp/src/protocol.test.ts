import test from 'node:test';
import assert from 'node:assert/strict';
import {
  McpGatewayHttpError,
  type McpGatewayClient,
  type McpGatewayManifest,
} from './client.js';
import { handleJsonRpcMessage } from './protocol.js';

function createStubGateway(overrides: Partial<McpGatewayClient> = {}): McpGatewayClient {
  const defaultManifest: McpGatewayManifest = {
    settings: {
      enabled: true,
      allowAnonymousDiscovery: false,
      allowedOrigins: [],
    },
    tools: [
      {
        name: 'momken_list_principals',
        title: 'List Directory Principals',
        description: 'List directory principals.',
        inputSchema: { type: 'object', properties: {} },
        readOnlyHint: true,
        destructiveHint: false,
        requiredScope: 'mcp:read',
        enabled: true,
      },
    ],
    resources: [
      {
        uri: 'momken://auth/discovery',
        name: 'OIDC Discovery Metadata',
        description: 'Discovery metadata',
        mimeType: 'application/json',
        requiredScope: 'mcp:read',
      },
    ],
  };

  return {
    getManifest: async () => defaultManifest,
    callTool: async (_token, toolName, args) => ({
      toolName,
      result: { ok: true, args },
    }),
    readResource: async (_token, uri) => ({
      uri,
      mimeType: 'application/json',
      contents: '{"issuer":"http://localhost:3000/v1"}',
    }),
    ...overrides,
  };
}

test('initialize negotiates supported MCP protocol version and capabilities', async () => {
  const { response, httpStatus } = await handleJsonRpcMessage(
    {
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    },
    createStubGateway(),
    undefined,
  );

  assert.equal(httpStatus, 200);
  assert.ok(response && 'result' in response);
  assert.equal(response.result.protocolVersion, '2025-03-26');
  assert.deepEqual(response.result.serverInfo, {
    name: 'momken-auth-mcp',
    version: '0.1.0',
  });
});

test('tools/list forwards bearer token and maps annotations', async () => {
  let receivedToken: string | undefined;
  const gateway = createStubGateway({
    getManifest: async (token) => {
      receivedToken = token;
      return createStubGateway().getManifest(token);
    },
  });

  const { response } = await handleJsonRpcMessage(
    { jsonrpc: '2.0', id: 2, method: 'tools/list' },
    gateway,
    'mmcp_secret',
  );

  assert.equal(receivedToken, 'mmcp_secret');
  assert.ok(response && 'result' in response);
  const tools = response.result.tools as Array<Record<string, unknown>>;
  assert.equal(tools.length, 1);
  assert.equal(tools[0]?.name, 'momken_list_principals');
});

test('tools/call wraps structured result and maps 401 unauthorized cleanly', async () => {
  const successRes = await handleJsonRpcMessage(
    {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'momken_list_principals', arguments: { limit: 10 } },
    },
    createStubGateway(),
    'mmcp_secret',
  );
  assert.equal(successRes.httpStatus, 200);
  assert.ok(successRes.response && 'result' in successRes.response);
  assert.equal(successRes.response.result.isError, false);

  const unauthRes = await handleJsonRpcMessage(
    {
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'momken_list_principals', arguments: {} },
    },
    createStubGateway({
      callTool: async () => {
        throw new McpGatewayHttpError('Bearer MCP access token is required', 401);
      },
    }),
    undefined,
  );
  assert.equal(unauthRes.httpStatus, 401);
  assert.ok(unauthRes.response && 'error' in unauthRes.response);
  assert.equal(unauthRes.response.error.code, -32001);
});

test('resources/read returns resource contents array', async () => {
  const { response } = await handleJsonRpcMessage(
    {
      jsonrpc: '2.0',
      id: 5,
      method: 'resources/read',
      params: { uri: 'momken://auth/discovery' },
    },
    createStubGateway(),
    'mmcp_secret',
  );
  assert.ok(response && 'result' in response);
  const contents = response.result.contents as Array<Record<string, unknown>>;
  assert.equal(contents[0]?.uri, 'momken://auth/discovery');
});

test('prompts/list and prompts/get return operator workflow prompts', async () => {
  const listRes = await handleJsonRpcMessage(
    { jsonrpc: '2.0', id: 6, method: 'prompts/list' },
    createStubGateway(),
    undefined,
  );
  assert.ok(listRes.response && 'result' in listRes.response);
  const prompts = listRes.response.result.prompts as Array<Record<string, unknown>>;
  assert.equal(prompts.length, 2);

  const getRes = await handleJsonRpcMessage(
    {
      jsonrpc: '2.0',
      id: 7,
      method: 'prompts/get',
      params: {
        name: 'onboard-oauth-client',
        arguments: { appName: 'CRM', redirectUri: 'https://crm.example.com/cb' },
      },
    },
    createStubGateway(),
    undefined,
  );
  assert.ok(getRes.response && 'result' in getRes.response);
  const messages = getRes.response.result.messages as Array<{
    content: { text: string };
  }>;
  assert.match(messages[0]!.content.text, /CRM/);
});

test('notifications/initialized returns 202 with null response', async () => {
  const { response, httpStatus } = await handleJsonRpcMessage(
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    createStubGateway(),
    undefined,
  );
  assert.equal(httpStatus, 202);
  assert.equal(response, null);
});
