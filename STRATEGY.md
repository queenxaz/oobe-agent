# Strategy — "Dual-Regime SOL/USDC Paper Agent"

## Idea in one paragraph

Trade SOL/USDC only when the trend is up, buy pullbacks to the fast EMA, size by risk (not by conviction), and let hard guardrails — not discretion — decide exits. In a downtrend the agent does nothing. That is the whole edge claim: **discipline, not prediction**.

## Signals (hourly bars)

1. **Regime filter:** EMA-20 vs EMA-50 on hourly closes.
   - EMA-20 > EMA-50 → uptrend, entries allowed (long-only).
   - EMA-20 < EMA-50 → downtrend, flat. No shorts in v1.
2. **Entry (uptrend only):** price pulls back to within 0.5 ATR of EMA-20 **and** RSI(14) < 55.
3. **Exits:** stop-loss 4% below entry, take-profit 8% above entry, or trend flip (EMA-20 < EMA-50).
4. **Sizing:** risk 1% of NAV per trade; position = risk / stop distance, capped at 25% of NAV.

## Mandate (guardrails — `src/config.ts`)

| Rule | Value |
|---|---|
| Virtual starting NAV | $10,000 USDC |
| Max position | 25% of NAV |
| Risk per trade | 1% of NAV |
| Stop-loss / take-profit | -4% / +8% |
| Daily loss cap | 3% of NAV → halt for the day |
| Max trades/day | 6 |
| Cooldown between trades | 5 min |
| Simulated fee / slippage | 0.1% / 0.1% per fill |

These mirror the Steve Capital mandate concept (spending limits, risk parameters, execution mandates) in a paper-trading form.

## Backtest — honest results

30 days of SOL hourly bars (CoinGecko, 2026-11-01 → 2026-12-01, 720 bars). Full series traded, no cherry-picking. Report: `data/backtest-report.json`.

| Metric | Strategy | Buy-and-hold SOL |
|---|---|---|
| Return | -0.61% | -22.83% |
| Final NAV | $9,938.79 | $7,717 (on $10,000) |
| Trades | 12 (6 round trips) | — |
| Win rate | 33.3% (2W / 4L) | — |
| Max drawdown | 1.67% | ~23% |
| Profit factor | 0.83 | — |
| Fees paid | $29.86 | — |
| Realized PnL | -$46.26 | — |

**How to read this:** SOL fell 23% in the window. The agent stayed flat through the downtrend (0 trades on the 90-day daily backtest for the same reason) and lost only 0.61% on the hourly backtest. Profit factor 0.83 < 1 means the strategy **loses slightly after fees** — it is a capital-preservation system, not a money printer. No edge is claimed. Any submission that claims otherwise would be dishonest.

## What would make it better (future work, not done here)

- Short side in downtrends (needs perps — Adrena/Phoenix via SAP MCP — and real risk work).
- Volatility-regime position scaling (currently fixed risk fraction).
- Multi-asset rotation (SOL / JUP / USDC) instead of single-asset.
- Walk-forward validation instead of a single 30-day window.
