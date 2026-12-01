/**
 * Live paper-trading loop: poll SOL price every minute, maintain the hourly
 * bar series, evaluate the strategy, enforce the mandate, and paper-trade.
 * Writes state + backtest report to data/ so the dashboard can serve them.
 * Never places on-chain transactions.
 */
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_MANDATE } from './config.js';
import { evaluate, checkExit } from './strategy.js';
import { buy, sellAll, newPaperState, navUsdc, performance, recordEquity, canTrade, type PaperState } from './paper.js';
import { getSolPriceCoingecko, getSolHourlyBars } from './prices.js';
import type { Bar } from './indicators.js';
import { probeSapMcp } from './sap.js';
import { readDevnetPortfolio } from './chain.js';
import { serveDashboard, type DashboardContext } from './dashboard.js';
import type { BacktestReport } from './backtest.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');
const STATE_PATH = join(DATA, 'paper-state.json');
const BACKTEST_PATH = join(DATA, 'backtest-report.json');

export function loadState(): PaperState {
  try {
    if (existsSync(STATE_PATH)) {
      return JSON.parse(readFileSync(STATE_PATH, 'utf8')) as PaperState;
    }
  } catch {
    // fall through to fresh state
  }
  return newPaperState(DEFAULT_MANDATE.startingNavUsdc);
}

export function saveState(state: PaperState): void {
  mkdirSync(DATA, { recursive: true });
  writeFileSync(STATE_PATH, JSON.stringify(state, null, 2));
}

export function loadBacktest(): BacktestReport | null {
  try {
    if (existsSync(BACKTEST_PATH)) return JSON.parse(readFileSync(BACKTEST_PATH, 'utf8')) as BacktestReport;
  } catch {
    // ignore
  }
  return null;
}

export async function runAgentLoop(opts: { dashboardPort?: number; maxTicks?: number } = {}): Promise<void> {
  const state = loadState();
  const startedAt = Date.now();
  console.log('[oobe-agent] starting paper-trading loop (virtual NAV $10,000, devnet read-only)');
  console.log('[oobe-agent] probing OOBE SAP MCP (free tools only)...');
  const sapProbe = await probeSapMcp();
  console.log(
    `[oobe-agent] SAP MCP: reachable=${sapProbe.reachable} toolsListed=${sapProbe.toolsListed} freeSeen=[${sapProbe.freeToolsSeen.join(',')}] agentStart=${sapProbe.agentStartOk} pythPrice=${sapProbe.pythPriceUsd ?? 'n/a'}${sapProbe.error ? ` error=${sapProbe.error}` : ''}`,
  );
  const devnet = await readDevnetPortfolio().catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }));
  console.log(`[oobe-agent] devnet wallet: ${JSON.stringify(devnet)}`);

  let bars: Bar[] = await getSolHourlyBars(14).catch((e: unknown): Bar[] => {
    console.log(`[oobe-agent] could not seed hourly bars: ${e instanceof Error ? e.message : String(e)}`);
    return [];
  });
  console.log(`[oobe-agent] seeded ${bars.length} hourly bars`);

  const ctx: DashboardContext = { state, price: 0, lastSignal: null, backtest: loadBacktest(), sapProbe, startedAt };
  if (opts.dashboardPort) serveDashboard(ctx, opts.dashboardPort);

  let tick = 0;
  for (;;) {
    tick += 1;
    try {
      const price = await getSolPriceCoingecko();
      ctx.price = price;
      // Maintain the hourly bar series.
      const now = Date.now();
      const last = bars[bars.length - 1];
      if (last && now - last.time < 3_500_000) {
        last.high = Math.max(last.high, price);
        last.low = Math.min(last.low, price);
        last.close = price;
      } else {
        bars.push({ open: price, high: price, low: price, close: price, time: now });
        if (bars.length > 400) bars.splice(0, bars.length - 400);
      }

      // Exit first.
      if (state.position) {
        const exitReason = checkExit(state.position.entryPrice, price, bars, DEFAULT_MANDATE);
        if (exitReason) {
          const t = sellAll(state, price, exitReason, DEFAULT_MANDATE);
          if (t) console.log(`[tick ${tick}] SELL ${t.sizeSol.toFixed(4)} SOL @ $${t.price.toFixed(2)} — ${exitReason} (PnL $${(t.realizedPnlUsdc ?? 0).toFixed(2)})`);
        }
      }
      // Entry.
      if (!state.position) {
        const nav = navUsdc(state, price);
        const signal = evaluate(bars, nav, DEFAULT_MANDATE);
        ctx.lastSignal = signal;
        if (signal.action === 'LONG' && signal.sizeSol > 0) {
          const check = canTrade(state, price, DEFAULT_MANDATE);
          if (check.ok) {
            const t = buy(state, price, signal.sizeSol, signal.reason, DEFAULT_MANDATE);
            if (t) console.log(`[tick ${tick}] BUY ${t.sizeSol.toFixed(4)} SOL @ $${t.price.toFixed(2)} — ${signal.reason}`);
          } else {
            console.log(`[tick ${tick}] signal LONG blocked by mandate: ${check.reason}`);
          }
        } else {
          console.log(`[tick ${tick}] price $${price.toFixed(2)} · ${signal.regime} · RSI ${Number.isNaN(signal.rsi14) ? 'n/a' : signal.rsi14.toFixed(1)} · ${signal.reason} · NAV $${navUsdc(state, price).toFixed(2)}`);
        }
      } else {
        console.log(`[tick ${tick}] price $${price.toFixed(2)} · holding ${state.position.sizeSol.toFixed(4)} SOL @ $${state.position.entryPrice.toFixed(2)} · NAV $${navUsdc(state, price).toFixed(2)}`);
      }
      recordEquity(state, price);
      saveState(state);
    } catch (err) {
      console.log(`[tick ${tick}] error: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (opts.maxTicks !== undefined && tick >= opts.maxTicks) break;
    await new Promise((r) => setTimeout(r, DEFAULT_MANDATE.pollIntervalMs));
  }
  const perf = performance(state, ctx.price || 0);
  console.log(`[oobe-agent] stopped after ${tick} ticks. NAV $${perf.nav.toFixed(2)} (${perf.totalReturnPct.toFixed(2)}%), ${perf.trades} trades.`);
}
