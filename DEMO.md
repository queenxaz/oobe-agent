# Demo script — OOBE Agent (for the submission video, ~2–3 min)

Target: show the agent is real, working, and honest. No faked PnL, no real funds.

## Shot list

### 0:00–0:20 — What this is
- Show the Superteam Earn listing page (OOBE bounty) + this repo.
- Say: "Autonomous capital agent on Solana. Paper trading, devnet only, no real funds. Built for the OOBE / Steve Capital challenge."

### 0:20–0:50 — Tests + backtest (terminal)
- Run: `pnpm test` → show **20 tests pass**.
- Run: `pnpm backtest` → show the real output:
  - 720 hourly bars, SOL $94.85 → $73.19
  - Strategy -0.61% vs buy-and-hold -22.83%, 12 trades, max drawdown 1.67%
- Say the honest line: "It preserves capital in a downtrend. Profit factor 0.83 — it does not claim an edge."

### 0:50–1:20 — Live loop (terminal)
- Run: `pnpm demo` (or `pnpm dev` for 2–3 ticks).
- Show: SAP MCP probe result, devnet wallet address, live ticks with price / regime / RSI / NAV.
- Point out the mandate line: "Every tick is guardrail-checked — max 25% NAV, daily loss cap 3%."

### 1:20–1:50 — MCP server
- Run the MCP server and `tools/list`: show the 5 tools
  (`oobe_get_portfolio`, `oobe_get_signal`, `oobe_get_performance`, `oobe_paper_trade`, `oobe_get_mandate`).
- Say: "The agent is itself an MCP server — it plugs into the Steve Capital MCP Workspace pattern."

### 1:50–2:20 — Dashboard
- Open `http://localhost:3000` (or `docs/demo.html` on GitHub Pages).
- Show: NAV card, equity curve, backtest panel, trade table.

### 2:20–2:30 — Close
- Repo link + "paper trading only, devnet only, no real funds."
- Note the on-platform step (Steve Capital deploy + 20 USDC funding) is a separate, owner-only step — see SUBMISSION.md.

## Assets already prepared

- `demo/terminal-demo.txt` — full transcript of a real demo run (probe + backtest + 3 live ticks), captured 2026-12-01.
- `docs/demo.html` — static dashboard snapshot from the same run (serve via GitHub Pages).
- `data/backtest-report.json` — machine-readable backtest report.

## Still to record

- The actual screen recording / edited video file (not produced here — needs a screen recorder + voiceover).
- Optional: a live run of `pnpm dev` for a few minutes to catch a real signal/trade on camera (market-dependent; the agent trades only on setup).
