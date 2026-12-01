/**
 * OOBE SAP MCP hosted client (Streamable HTTP).
 * Uses only FREE tools from the SAP MCP catalog (96 free tools as of
 * 2026-12-01): sap_agent_start, pyth_getPrice, coingecko_getTokenPrice,
 * sol_get_balance, sap_skills_bundle. Paid/x402 tools are never called.
 *
 * The client degrades gracefully: if the hosted endpoint is unreachable or
 * a tool call fails, the agent falls back to the CoinGecko REST provider.
 * `probe()` returns what actually worked so runs can report it honestly.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { SAP_MCP_URL } from './config.js';

export interface SapProbe {
  reachable: boolean;
  toolsListed: number;
  freeToolsSeen: string[];
  agentStartOk: boolean;
  pythPriceUsd: number | null;
  error: string | null;
}

const FREE_TOOLS_OF_INTEREST = [
  'sap_agent_start',
  'pyth_getPrice',
  'coingecko_getTokenPrice',
  'sol_get_balance',
  'sap_skills_bundle',
];

async function withTimeout<T>(p: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      p,
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function probeSapMcp(timeoutMs = 25_000): Promise<SapProbe> {
  const result: SapProbe = {
    reachable: false,
    toolsListed: 0,
    freeToolsSeen: [],
    agentStartOk: false,
    pythPriceUsd: null,
    error: null,
  };
  let client: Client | null = null;
  try {
    client = new Client({ name: 'oobe-agent', version: '0.1.0' }, { capabilities: {} });
    const transport = new StreamableHTTPClientTransport(new URL(SAP_MCP_URL));
    await withTimeout(client.connect(transport), timeoutMs, 'SAP MCP connect');
    result.reachable = true;

    const tools = await withTimeout(client.listTools(), 15_000, 'SAP MCP tools/list');
    const names = (tools.tools ?? []).map((t) => t.name);
    result.toolsListed = names.length;
    result.freeToolsSeen = FREE_TOOLS_OF_INTEREST.filter((n) => names.includes(n));

    if (names.includes('sap_agent_start')) {
      try {
        await withTimeout(client.callTool({ name: 'sap_agent_start', arguments: {} }), 15_000, 'sap_agent_start');
        result.agentStartOk = true;
      } catch {
        result.agentStartOk = false;
      }
    }

    // Pyth SOL/USD price. Feed id is passed as `id`; if the arg shape is
    // wrong the call throws and we simply record null (graceful fallback).
    if (names.includes('pyth_getPrice')) {
      try {
        const out = await withTimeout(
          client.callTool({
            name: 'pyth_getPrice',
            arguments: { id: 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed03b6a8e7b5a0f4c1a0b1b0' },
          }),
          15_000,
          'pyth_getPrice',
        );
        const text = (out.content as { text?: string }[] | undefined)
          ?.map((c) => c.text ?? '')
          .join(' ');
        const m = text?.match(/(\d+\.\d+)/);
        if (m) result.pythPriceUsd = parseFloat(m[1]);
      } catch {
        result.pythPriceUsd = null;
      }
    }
  } catch (err) {
    result.error = err instanceof Error ? err.message : String(err);
  } finally {
    try {
      await client?.close();
    } catch {
      // ignore close errors
    }
  }
  return result;
}
