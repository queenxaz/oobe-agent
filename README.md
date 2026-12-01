# 🤖 OOBE Agent — Autonomous Capital Agent on Solana

[![Superteam Earn](https://img.shields.io/badge/Superteam%20Earn-OOBE%20Bounty-blue)](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards)
[![Solana](https://img.shields.io/badge/Solana-devnet-9945FF)](https://solana.com)
[![OOBE SAP MCP](https://img.shields.io/badge/OOBE%20SAP%20MCP-453%20tools-14F195)](https://mcp.sap.oobeprotocol.ai/tool-catalog.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6)](https://www.typescriptlang.org)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A working autonomous capital agent for Solana, built for the **OOBE Protocol / Steve Capital challenge** on [Superteam Earn](https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards) ($500 USDC).

It trades **SOL/USDC in paper mode** (simulated fills, no real funds, no on-chain transactions) with a rules-based dual-regime strategy, a programmable guardrail mandate, devnet portfolio tracking, and its own MCP server — so it plugs into any MCP client, including the Steve Capital MCP Workspace pattern.

> **Honest status:** this repo is the engineering deliverable. The on-platform part of the bounty (deploying an agent on Steve Capital + funding the agent wallet with ≥ 20 USDC + earning Arena XP) requires the owner's own sign-in and real capital, and is **not** done by this repo. See [SUBMISSION.md](SUBMISSION.md) for the full checklist and blockers.

## What it does

- **Strategy engine** (`src/strategy.ts`) — dual-regime SOL/USDC: EMA-20/EMA-50 trend filter, pullback entries to EMA-20 with RSI(14), risk-based sizing (1% NAV risk/trade, max 25% NAV/position), stop-loss 4% / take-profit 8% / trend-flip exits. Long-only in v1.
- **Guardrail mandate** (`src/config.ts`) — mirrors Steve Capital mandates: max position, daily loss cap (3% NAV halts trading), max 6 trades/day, 5-min cooldown, slippage + fee model.
- **Paper-trading engine** (`src/paper.ts`) — simulated fills, persistent ledger (`data/paper-state.json`), full performance metrics (return, win rate, max drawdown, profit factor).
- **Price providers** (`src/prices.ts`) — CoinGecko public API (no key). Jupiter price API v2 returned 404 from this environment, so it is a best-effort probe only.
- **OOBE SAP MCP client** (`src/sap.ts`) — connects to the hosted SAP MCP at `https://mcp.sap.oobeprotocol.ai/mcp` and uses only **free** tools (`sap_agent_start`, `pyth_getPrice`, `coingecko_getTokenPrice`, `sol_get_balance`). Verified 2026-12-01: the catalog is reachable (453 tools, 96 free) but a live MCP session could not be established from this VM (connection hangs, times out at 25s) — the agent degrades gracefully to CoinGecko and reports the probe result. See [SUBMISSION.md](SUBMISSION.md).
- **Devnet portfolio** (`src/chain.ts`) — fresh devnet-only keypair, generated locally, used only for devnet balance reads. Mainnet is never touched.
- **Own MCP server** (`src/mcp-server.ts`) — stdio server exposing `oobe_get_portfolio`, `oobe_get_signal`, `oobe_get_performance`, `oobe_paper_trade`, `oobe_get_mandate`.
- **Dashboard** (`src/dashboard.ts`) — live status page + JSON API (`/api/status`).

## Backtest (honest numbers, 30d SOL hourly, 2026-11-01 → 2026-12-01)

| | Strategy | Buy-and-hold SOL |
|---|---|---|
| Return | **-0.61%** | -22.83% |
| Final NAV | $9,938.79 (from $10,000) | — |
| Trades | 12 (6 round trips) | — |
| Win rate | 33.3% | — |
| Max drawdown | 1.67% | 22.83% |
| Profit factor | 0.83 | — |
| Fees paid | $29.86 | — |

Read it plainly: in a month when SOL fell 23%, the agent preserved capital (-0.61%) with a 1.67% max drawdown. It does **not** claim an edge — profit factor 0.83 means it loses slightly after fees. Full report: `data/backtest-report.json`. Details: [STRATEGY.md](STRATEGY.md).

## Quick start

```bash
pnpm install
pnpm test          # 20 unit tests
pnpm backtest      # 30d SOL hourly backtest (CoinGecko, free)
pnpm demo          # scripted demo: SAP probe + backtest + 3 live ticks
pnpm dev           # live paper-trading loop + dashboard on :3000
pnpm mcp           # start the agent MCP server (stdio)
pnpm status        # current paper portfolio
pnpm probe         # probe the OOBE SAP MCP hosted endpoint
```

Requires Node ≥ 22.12. No API keys, no paid services, no real funds.

## Deployment (free)

- **Render (free tier):** `render.yaml` deploys the dashboard + agent loop as a free web service. One-click: [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy)
- **Docker:** `Dockerfile` (Node 22, `pnpm install --frozen-lockfile`, `pnpm build`, `node dist/cli.js run`).
- **Static demo:** `docs/demo.html` is a snapshot of the live dashboard from a real run — serve it from GitHub Pages.

## Demo

- Scripted terminal demo: [demo/terminal-demo.txt](demo/terminal-demo.txt)
- Video script: [DEMO.md](DEMO.md)
- Live dashboard snapshot: [docs/demo.html](docs/demo.html)

## Project layout

```
src/
  config.ts      mandate + endpoints
  indicators.ts  EMA / ATR / RSI (pure, tested)
  strategy.ts    dual-regime signal engine
  paper.ts       paper-trading engine + metrics
  prices.ts      CoinGecko (+ Jupiter probe)
  sap.ts         OOBE SAP MCP client (free tools only)
  chain.ts       devnet-only portfolio reader
  backtest.ts    backtest runner
  mcp-server.ts  the agent as an MCP server
  dashboard.ts   HTTP dashboard + JSON API
  agent.ts       live paper-trading loop
  cli.ts         CLI (run/backtest/mcp/dashboard/demo/probe/status)
test/            20 unit tests (node:test)
docs/demo.html   static dashboard snapshot (GitHub Pages)
demo/            terminal demo transcript + video script
```

## Links

- Bounty: https://superteam.fun/earn/listing/build-an-autonomous-capital-agent-on-solana-and-compete-for-dollar500-in-rewards
- Steve Capital: https://steve.oobeprotocol.ai
- OOBE Protocol: https://www.oobeprotocol.ai
- SAP MCP catalog: https://mcp.sap.oobeprotocol.ai/tool-catalog.json
- SAP MCP repo: https://github.com/oobe-protocol/sap-mcp

## License

MIT — see [LICENSE](LICENSE).
