#!/usr/bin/env node
import { createInterface } from 'node:readline';
import { createHttpGatewayClient } from './client.js';
import { handleJsonRpcMessage } from './protocol.js';

const API_URL = process.env.MOMKEN_API_URL || 'http://127.0.0.1:3001';
const MCP_TOKEN = process.env.MOMKEN_MCP_TOKEN?.trim() || undefined;

const gateway = createHttpGatewayClient(API_URL);
const rl = createInterface({
  input: process.stdin,
  crlfDelay: Infinity,
});

async function processLine(line: string): Promise<void> {
  const trimmed = line.trim();
  if (!trimmed) return;

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed) as unknown;
  } catch (error) {
    const errorPayload = {
      jsonrpc: '2.0',
      id: null,
      error: {
        code: -32700,
        message: error instanceof Error ? error.message : 'Parse error',
      },
    };
    process.stdout.write(`${JSON.stringify(errorPayload)}\n`);
    return;
  }

  const { response } = await handleJsonRpcMessage(parsed, gateway, MCP_TOKEN);
  if (response) {
    process.stdout.write(`${JSON.stringify(response)}\n`);
  }
}

rl.on('line', (line) => {
  void processLine(line).catch((error: unknown) => {
    process.stderr.write(
      `[momken-mcp stdio] Error handling message: ${error instanceof Error ? error.message : String(error)}\n`,
    );
  });
});
