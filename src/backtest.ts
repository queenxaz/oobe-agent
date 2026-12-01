/**
 * Backtest runner: runs the strategy over historical SOL bars (daily closes
 * from CoinGecko, or a supplied bar series for tests) and returns honest
 * metrics. No cherry-picking: the full series is traded, every signal is
 * logged, and the report is written to data/backtest-report.json.
 */
import { evaluate, checkExit, MIN_BARS } from './strategy.js';
import { buy, sellAll, newPaperState, performance, recordEquity, navUsdc, type PaperState } from './paper.js';
import type { Mandate } from './config.js';
import type { Bar } from './indicators.js';

export interface BacktestReport {
  bars: number;
  startTime: number;
  endTime: number;
  startPrice: number;
  endPrice: number;
  buyHoldReturnPct: number;
  strategyReturnPct: number;
  trades: number;
  roundTrips: number;
  winRatePct: number;
  maxDrawdownPct: number;
  profitFactor: number | null;
  feesPaidUsdc: number;
  realizedPnlUsdc: number;
  finalNavUsdc: number;
  tradeLog: { time: number; side: string; price: number; sizeSol: number; reason: string; pnl?: number }[];
}

export function runBacktest(bars: Bar[], mandate: Mandate): BacktestReport {
  const state: PaperState = newPaperState(mandate.startingNavUsdc, bars[0]?.time ?? Date.now());
  const tradeLog: BacktestReport['tradeLog'] = [];

  for (let i = MIN_BARS; i < bars.length; i++) {
    const window = bars.slice(0, i + 1);
    const bar = bars[i];
    const price = bar.close;

    // Exit checks first (stop / take-profit / trend flip).
    if (state.position) {
      const exitReason = checkExit(state.position.entryPrice, price, window, mandate);
      if (exitReason) {
        const t = sellAll(state, price, exitReason, mandate, bar.time);
        if (t) {
          tradeLog.push({ time: bar.time, side: 'SELL', price: t.price, sizeSol: t.sizeSol, reason: exitReason, pnl: t.realizedPnlUsdc });
        }
      }
    }

    // Entry.
    if (!state.position) {
      const signal = evaluate(window, navUsdc(state, price), mandate);
      if (signal.action === 'LONG' && signal.sizeSol > 0) {
        const t = buy(state, price, signal.sizeSol, signal.reason, mandate, bar.time);
        if (t) tradeLog.push({ time: bar.time, side: 'BUY', price: t.price, sizeSol: t.sizeSol, reason: signal.reason });
      }
    }

    recordEquity(state, price, bar.time);
  }

  // Close any open position at the last price for a fair final NAV.
  const lastPrice = bars[bars.length - 1].close;
  if (state.position) {
    const t = sellAll(state, lastPrice, 'backtest end — close at last price', mandate, bars[bars.length - 1].time);
    if (t) tradeLog.push({ time: bars[bars.length - 1].time, side: 'SELL', price: t.price, sizeSol: t.sizeSol, reason: 'backtest end', pnl: t.realizedPnlUsdc });
  }
  recordEquity(state, lastPrice, bars[bars.length - 1].time);

  const perf = performance(state, lastPrice);
  const startPrice = bars[0].close;
  const buyHold = ((lastPrice - startPrice) / startPrice) * 100;
  return {
    bars: bars.length,
    startTime: bars[0].time,
    endTime: bars[bars.length - 1].time,
    startPrice,
    endPrice: lastPrice,
    buyHoldReturnPct: buyHold,
    strategyReturnPct: perf.totalReturnPct,
    trades: perf.trades,
    roundTrips: perf.wins + perf.losses,
    winRatePct: perf.winRatePct,
    maxDrawdownPct: perf.maxDrawdownPct,
    profitFactor: perf.profitFactor,
    feesPaidUsdc: perf.feesPaidUsdc,
    realizedPnlUsdc: perf.realizedPnlUsdc,
    finalNavUsdc: perf.nav,
    tradeLog,
  };
}
