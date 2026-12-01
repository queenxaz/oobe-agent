/**
 * The agent as its own MCP server (stdio transport), so it can be plugged
 * into any MCP client — including the Steve Capital MCP Workspace pattern.
 * Tools are read-only except oobe_paper_trade, which is bound by the same
 * mandate guardrails as the live loop (paper fills only, never on-chain).
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { DEFAULT_MANDATE } from './config.js';
import { evaluate, checkExit } from './strategy.js';
import { buy, sellAll, newPaperState, navUsdc, performance, canTrade, type PaperState } from './paper.js';
import { getSolPriceCoingecko, getSolHourlyBars } from './prices.js';
import { readDevnetPortfolio } from './chain.js';

export function createAgentState(): { state: PaperState; bars: Awaited<ReturnType<typeof getSolHourlyBars>> } {
  return { state: newPaperState(DEFAULT_MANDATE.startingNavUsdc), bars: [] };
}

export async function startMcpServer(): Promise<void> {
  const server = new McpServer({ name: 'oobe-agent', version: '0.1.0' });
  const ctx = createAgentState();
  try {
    ctx.bars = await getSolHourlyBars(14);
  } catch {
    ctx.bars = [];
  }

  server.tool(
    'oobe_get_portfolio',
    'Paper portfolio + devnet wallet balance (devnet only, no real funds).',
    {},
    async () => {
      const price = await getSolPriceCoingecko();
      const devnet = await readDevnetPortfolio().catch(() => null);
      const perf = performance(ctx.state, price);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              {
                mode: 'paper-trading',
                network: 'devnet (read-only)',
                solPriceUsd: price,
                navUsdc: perf.nav,
                cashUsdc: ctx.state.cashUsdc,
                position: ctx.state.position,
                devnetWallet: devnet,
                performance: perf,
              },
              null,
              2,
            ),
          },
        ],
      };
    },
  );

  server.tool(
    'oobe_get_signal',
    'Current strategy signal for SOL/USDC (EMA trend + pullback + RSI).',
    {},
    async () => {
      const price = await getSolPriceCoingecko();
      if (ctx.bars.length >= 60) {
        const last = ctx.bars[ctx.bars.length - 1];
        last.close = price;
        last.high = Math.max(last.high, price);
        last.low = Math.min(last.low, price);
      }
      const signal = evaluate(ctx.bars, navUsdc(ctx.state, price), DEFAULT_MANDATE);
      return { content: [{ type: 'text', text: JSON.stringify(signal, null, 2) }] };
    },
  );

  server.tool(
    'oobe_get_performance',
    'Paper-trading performance metrics and trade history.',
    {},
    async () => {
      const price = await getSolPriceCoingecko();
      const perf = performance(ctx.state, price);
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ performance: perf, trades: ctx.state.trades.slice(-20) }, null, 2),
          },
        ],
      };
    },
  );

  server.tool(
    'oobe_paper_trade',
    'Place a PAPER trade (simulated fill, guardrail-checked). No on-chain transaction is ever created.',
    {
      side: z.enum(['BUY', 'SELL']),
      sizeSol: z.number().positive().optional(),
      reason: z.string().optional(),
    },
    async ({ side, sizeSol, reason }) => {
      const price = await getSolPriceCoingecko();
      const check = canTrade(ctx.state, price, DEFAULT_MANDATE);
      if (!check.ok) {
        return { content: [{ type: 'text', text: `BLOCKED by mandate: ${check.reason}` }] };
      }
      if (side === 'BUY') {
        const signal = evaluate(ctx.bars, navUsdc(ctx.state, price), DEFAULT_MANDATE);
        const size = sizeSol ?? signal.sizeSol;
        if (size <= 0) return { content: [{ type: 'text', text: 'No valid size: strategy gives no entry now.' }] };
        const t = buy(ctx.state, price, size, reason ?? 'manual paper BUY via MCP', DEFAULT_MANDATE);
        return { content: [{ type: 'text', text: t ? JSON.stringify(t, null, 2) : 'BUY rejected: insufficient paper cash.' }] };
      }
      const exitReason = ctx.state.position
        ? checkExit(ctx.state.position.entryPrice, price, ctx.bars, DEFAULT_MANDATE) ?? (reason ?? 'manual paper SELL via MCP')
        : 'no open position';
      const t = sellAll(ctx.state, price, exitReason, DEFAULT_MANDATE);
      return { content: [{ type: 'text', text: t ? JSON.stringify(t, null, 2) : `SELL rejected: ${exitReason}` }] };
    },
  );

  server.tool(
    'oobe_get_mandate',
    'The agent mandate: guardrails that bound every action.',
    {},
    async () => ({ content: [{ type: 'text', text: JSON.stringify(DEFAULT_MANDATE, null, 2) }] }),
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('[oobe-agent] MCP server running on stdio. Tools: oobe_get_portfolio, oobe_get_signal, oobe_get_performance, oobe_paper_trade, oobe_get_mandate');
}
