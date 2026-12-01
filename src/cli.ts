#!/usr/bin/env node
/**
 * oobe-agent CLI
 *   run       — live paper-trading loop (+ dashboard on --port 3000)
 *   backtest  — 90-day SOL backtest, writes data/backtest-report.json
 *   mcp       — start the agent MCP server on stdio
 *   dashboard — serve the dashboard only (uses saved state)
 *   demo      — scripted demo: SAP probe + backtest + 3 live ticks, prints a summary
 *   probe     — probe the OOBE SAP MCP hosted endpoint (free tools only)
 *   status    — print current paper portfolio + performance
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_MANDATE } from './config.js';
import { runBacktest } from './backtest.js';
import { getSolPriceCoingecko, getSolHourlyBars } from './prices.js';
import { probeSapMcp } from './sap.js';
import { readDevnetPortfolio } from './chain.js';
import { startMcpServer } from './mcp-server.js';
import { runAgentLoop, loadState, loadBacktest } from './agent.js';
import { serveDashboard } from './dashboard.js';
import { performance, navUsdc } from './paper.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(ROOT, 'data');

function usage(): void {
  console.log('Usage: oobe-agent <run|backtest|mcp|dashboard|demo|probe|status> [--port N] [--ticks N]');
}

async function cmdBacktest(): Promise<void> {
  console.log('[backtest] fetching 30d SOL hourly bars from CoinGecko...');
  const bars = await getSolHourlyBars(30);
  console.log(`[backtest] ${bars.length} hourly bars, ${new Date(bars[0].time).toISOString().slice(0, 13)} → ${new Date(bars[bars.length - 1].time).toISOString().slice(0, 13)}`);
  const report = runBacktest(bars, DEFAULT_MANDATE);
  mkdirSync(DATA, { recursive: true });
  writeFileSync(join(DATA, 'backtest-report.json'), JSON.stringify(report, null, 2));
  console.log('[backtest] ---- RESULT (honest, full-series) ----');
  console.log(`  bars: ${report.bars} | SOL $${report.startPrice.toFixed(2)} → $${report.endPrice.toFixed(2)}`);
  console.log(`  buy-and-hold: ${report.buyHoldReturnPct.toFixed(2)}%`);
  console.log(`  strategy:     ${report.strategyReturnPct.toFixed(2)}% | final NAV $${report.finalNavUsdc.toFixed(2)}`);
  console.log(`  trades: ${report.trades} (${report.roundTrips} round trips) | win rate ${report.winRatePct.toFixed(1)}%`);
  console.log(`  max drawdown: ${report.maxDrawdownPct.toFixed(2)}% | profit factor: ${report.profitFactor === null ? 'n/a' : report.profitFactor === Infinity ? '∞' : report.profitFactor.toFixed(2)}`);
  console.log(`  fees paid: $${report.feesPaidUsdc.toFixed(2)} | realized PnL: $${report.realizedPnlUsdc.toFixed(2)}`);
  console.log('[backtest] report written to data/backtest-report.json');
}

async function cmdProbe(): Promise<void> {
  const probe = await probeSapMcp();
  console.log(JSON.stringify(probe, null, 2));
}

async function cmdStatus(): Promise<void> {
  const state = loadState();
  const price = await getSolPriceCoingecko();
  const perf = performance(state, price);
  console.log(`SOL $${price.toFixed(2)} | NAV $${perf.nav.toFixed(2)} (${perf.totalReturnPct.toFixed(2)}%) | cash $${state.cashUsdc.toFixed(2)} | position ${state.position ? `${state.position.sizeSol.toFixed(4)} SOL @ $${state.position.entryPrice.toFixed(2)}` : 'none'} | trades ${perf.trades} (${perf.wins}W/${perf.losses}L) | maxDD ${perf.maxDrawdownPct.toFixed(2)}%`);
}

async function cmdDemo(): Promise<void> {
  console.log('=== OOBE AGENT — DEMO ===');
  console.log('1) OOBE SAP MCP probe (free tools only)');
  const probe = await probeSapMcp();
  console.log(`   reachable=${probe.reachable} toolsListed=${probe.toolsListed} freeSeen=[${probe.freeToolsSeen.join(',')}] agentStart=${probe.agentStartOk}${probe.error ? ` error=${probe.error}` : ''}`);
  console.log('2) Devnet wallet (fresh devnet-only keypair, no real funds)');
  const devnet = await readDevnetPortfolio().catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }));
  console.log(`   ${JSON.stringify(devnet)}`);
  console.log('3) Backtest (30d SOL hourly)');
  await cmdBacktest();
  console.log('4) Live paper loop — 3 ticks (60s apart in real runs; demo uses 5s)');
  const { DEFAULT_MANDATE: M } = await import('./config.js');
  const origPoll = M.pollIntervalMs;
  (M as { pollIntervalMs: number }).pollIntervalMs = 5000;
  try {
    await runAgentLoop({ maxTicks: 3 });
  } finally {
    (M as { pollIntervalMs: number }).pollIntervalMs = origPoll;
  }
  console.log('=== DEMO DONE ===');
  console.log('State: data/paper-state.json | Backtest: data/backtest-report.json | Dashboard: pnpm dashboard');
}

async function main(): Promise<void> {
  const [cmd, ...rest] = process.argv.slice(2);
  const portArg = rest.find((a) => a.startsWith('--port='));
  const ticksArg = rest.find((a) => a.startsWith('--ticks='));
  const port = portArg ? parseInt(portArg.split('=')[1], 10) : 3000;
  const ticks = ticksArg ? parseInt(ticksArg.split('=')[1], 10) : undefined;
  switch (cmd) {
    case 'run':
      await runAgentLoop({ dashboardPort: rest.includes('--no-dashboard') ? undefined : port, maxTicks: ticks });
      break;
    case 'backtest':
      await cmdBacktest();
      break;
    case 'mcp':
      await startMcpServer();
      break;
    case 'dashboard': {
      const state = loadState();
      const price = await getSolPriceCoingecko().catch(() => 0);
      serveDashboard({ state, price, lastSignal: null, backtest: loadBacktest(), sapProbe: null, startedAt: Date.now() }, port);
      console.log('[dashboard] serving saved state (run `pnpm dev` for live updates)');
      break;
    }
    case 'demo':
      await cmdDemo();
      break;
    case 'probe':
      await cmdProbe();
      break;
    case 'status':
      await cmdStatus();
      break;
    default:
      usage();
      process.exit(cmd ? 1 : 0);
  }
}

main().catch((err: unknown) => {
  console.error('[oobe-agent] fatal:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
