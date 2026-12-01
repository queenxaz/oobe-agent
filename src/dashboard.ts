/**
 * Tiny HTTP dashboard: GET /api/status (JSON) and GET / (HTML page with an
 * inline NAV chart + trade table, no external assets). Also serves the
 * static snapshot at /demo.html when present.
 */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_MANDATE } from './config.js';
import { performance, navUsdc, type PaperState } from './paper.js';
import type { BacktestReport } from './backtest.js';

export interface DashboardContext {
  state: PaperState;
  price: number;
  lastSignal: unknown;
  backtest: BacktestReport | null;
  sapProbe: unknown;
  startedAt: number;
}

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function renderDashboard(ctx: DashboardContext): string {
  const perf = performance(ctx.state, ctx.price);
  const points = ctx.state.equityCurve.map((p) => p.navUsdc);
  const trades = [...ctx.state.trades].reverse().slice(0, 25);
  const rows = trades
    .map(
      (t) =>
        `<tr><td>${t.id}</td><td>${t.side}</td><td>$${t.price.toFixed(2)}</td><td>${t.sizeSol.toFixed(4)} SOL</td><td>$${t.notionalUsdc.toFixed(2)}</td><td>${t.realizedPnlUsdc !== undefined ? '$' + t.realizedPnlUsdc.toFixed(2) : '—'}</td><td>${escapeHtml(t.reason)}</td></tr>`,
    )
    .join('');
  const bt = ctx.backtest;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>OOBE Agent — Paper Trading Dashboard</title>
<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:24px auto;padding:0 16px;color:#111}h1{font-size:22px}.cards{display:flex;gap:12px;flex-wrap:wrap}.card{border:1px solid #ddd;border-radius:8px;padding:12px 16px;min-width:140px}.card b{font-size:20px;display:block}.muted{color:#666;font-size:13px}table{border-collapse:collapse;width:100%;font-size:13px}td,th{border-bottom:1px solid #eee;padding:6px;text-align:left}canvas{width:100%;height:180px;border:1px solid #ddd;border-radius:8px}</style></head><body>
<h1>🤖 OOBE Agent — Autonomous Capital Agent (Paper Trading)</h1>
<p class="muted">SOL/USDC · virtual NAV $${DEFAULT_MANDATE.startingNavUsdc.toLocaleString()} · devnet read-only · no real funds · live since ${new Date(ctx.startedAt).toISOString()}</p>
<div class="cards">
<div class="card">NAV<b>$${perf.nav.toFixed(2)}</b><span class="muted">${perf.totalReturnPct.toFixed(2)}% total</span></div>
<div class="card">SOL price<b>$${ctx.price.toFixed(2)}</b><span class="muted">CoinGecko</span></div>
<div class="card">Trades<b>${perf.trades}</b><span class="muted">${perf.wins}W / ${perf.losses}L · ${perf.winRatePct.toFixed(0)}% win</span></div>
<div class="card">Max drawdown<b>${perf.maxDrawdownPct.toFixed(2)}%</b><span class="muted">fees $${perf.feesPaidUsdc.toFixed(2)}</span></div>
</div>
<h2>Equity curve</h2><canvas id="c" width="860" height="180"></canvas>
<script>const pts=${JSON.stringify(points)};const cv=document.getElementById('c');const x=cv.getContext('2d');const min=Math.min(...pts),max=Math.max(...pts);x.strokeStyle='#2563eb';x.lineWidth=2;x.beginPath();pts.forEach((v,i)=>{const px=10+i*(840/Math.max(pts.length-1,1));const py=170-((v-min)/((max-min)||1))*160;x[i?'lineTo':'moveTo'](px,py)});x.stroke();</script>
${bt ? `<h2>Backtest (30d SOL hourly, honest numbers)</h2><p>Strategy ${bt.strategyReturnPct.toFixed(2)}% vs buy-and-hold ${bt.buyHoldReturnPct.toFixed(2)}% · ${bt.trades} trades · win rate ${bt.winRatePct.toFixed(1)}% · max DD ${bt.maxDrawdownPct.toFixed(2)}% · final NAV $${bt.finalNavUsdc.toFixed(2)}</p>` : '<p class="muted">No backtest report yet — run <code>pnpm backtest</code>.</p>'}
<h2>Recent trades</h2><table><tr><th>#</th><th>Side</th><th>Price</th><th>Size</th><th>Notional</th><th>Realized PnL</th><th>Reason</th></tr>${rows || '<tr><td colspan="7">No trades yet.</td></tr>'}</table>
<p class="muted">Mandate: max ${DEFAULT_MANDATE.maxPositionFraction * 100}% NAV/position · stop ${(DEFAULT_MANDATE.stopLossFraction * 100).toFixed(0)}% · take-profit ${(DEFAULT_MANDATE.takeProfitFraction * 100).toFixed(0)}% · daily loss cap ${(DEFAULT_MANDATE.dailyLossCapFraction * 100).toFixed(0)}% · max ${DEFAULT_MANDATE.maxTradesPerDay} trades/day.</p>
</body></html>`;
}

export function serveDashboard(ctx: DashboardContext, port: number): void {
  const server = createServer((req: IncomingMessage, res: ServerResponse) => {
    const url = req.url ?? '/';
    if (url === '/api/status') {
      const perf = performance(ctx.state, ctx.price);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ price: ctx.price, navUsdc: navUsdc(ctx.state, ctx.price), performance: perf, signal: ctx.lastSignal, sapProbe: ctx.sapProbe, startedAt: ctx.startedAt }, null, 2));
      return;
    }
    if (url === '/demo.html') {
      const p = join(ROOT, 'docs', 'demo.html');
      if (existsSync(p)) {
        res.writeHead(200, { 'content-type': 'text/html' });
        res.end(readFileSync(p, 'utf8'));
        return;
      }
    }
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end(renderDashboard(ctx));
  });
  server.listen(port, () => {
    console.log(`[oobe-agent] dashboard at http://localhost:${port}  (JSON: /api/status)`);
  });
}
