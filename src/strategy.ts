/**
 * Dual-regime SOL/USDC strategy.
 *
 * Regime: EMA-20 vs EMA-50 on hourly closes.
 *   - Uptrend (EMA20 > EMA50): long-only entries on pullback to the EMA-20
 *     band while RSI(14) is not overbought.
 *   - Downtrend / chop: flat. No shorts in v1 — capital preservation first.
 * Exits: stop-loss, take-profit, or trend flip.
 * Sizing: risk 1% of NAV per trade, capped at 25% of NAV in one position.
 *
 * This is a rules-based strategy with no claimed edge. Backtest results are
 * reported honestly in data/backtest-report.json.
 */
import { atr, ema, rsi, type Bar } from './indicators.js';
import type { Mandate } from './config.js';

export type SignalAction = 'LONG' | 'EXIT' | 'HOLD';

export interface Signal {
  action: SignalAction;
  price: number;
  reason: string;
  regime: 'uptrend' | 'downtrend' | 'unknown';
  emaFast: number;
  emaSlow: number;
  rsi14: number;
  atr14: number;
  /** Suggested position size in SOL (0 when no entry). */
  sizeSol: number;
}

export const MIN_BARS = 60;

export function evaluate(bars: Bar[], navUsdc: number, mandate: Mandate): Signal {
  const closes = bars.map((b) => b.close);
  const price = closes[closes.length - 1];
  const emaFastArr = ema(closes, 20);
  const emaSlowArr = ema(closes, 50);
  const rsiArr = rsi(closes, 14);
  const atrArr = atr(bars, 14);
  const i = closes.length - 1;
  const emaFast = emaFastArr[i];
  const emaSlow = emaSlowArr[i];
  const rsi14 = rsiArr[i];
  const atr14 = Number.isNaN(atrArr[i]) ? price * 0.02 : atrArr[i];

  const noSignal: Signal = {
    action: 'HOLD',
    price,
    reason: 'insufficient data',
    regime: 'unknown',
    emaFast,
    emaSlow,
    rsi14,
    atr14,
    sizeSol: 0,
  };
  if (bars.length < MIN_BARS || Number.isNaN(rsi14)) return noSignal;

  const regime = emaFast > emaSlow ? 'uptrend' : 'downtrend';
  const pullbackBand = 0.5 * atr14;
  const nearFastEma = price <= emaFast + pullbackBand && price >= emaFast - pullbackBand * 2;

  if (regime === 'uptrend' && nearFastEma && rsi14 < 55) {
    // Risk-based sizing: risk 1% NAV, stop is max(4%, 1.5x ATR) away.
    const stopDistance = Math.max(price * mandate.stopLossFraction, atr14 * 1.5);
    const riskUsdc = navUsdc * mandate.riskPerTradeFraction;
    let notional = riskUsdc / (stopDistance / price);
    const maxNotional = navUsdc * mandate.maxPositionFraction;
    if (notional > maxNotional) notional = maxNotional;
    return {
      action: 'LONG',
      price,
      reason: `uptrend pullback to EMA20 (RSI ${rsi14.toFixed(1)}, ATR ${atr14.toFixed(2)})`,
      regime,
      emaFast,
      emaSlow,
      rsi14,
      atr14,
      sizeSol: notional / price,
    };
  }

  if (regime === 'downtrend') {
    return {
      action: 'EXIT',
      price,
      reason: 'trend flipped down (EMA20 < EMA50) — exit longs',
      regime,
      emaFast,
      emaSlow,
      rsi14,
      atr14,
      sizeSol: 0,
    };
  }

  return {
    action: 'HOLD',
    price,
    reason: `uptrend but no pullback setup (RSI ${rsi14.toFixed(1)})`,
    regime,
    emaFast,
    emaSlow,
    rsi14,
    atr14,
    sizeSol: 0,
  };
}

/** Exit check for an open long position. Returns a reason or null. */
export function checkExit(
  entryPrice: number,
  price: number,
  bars: Bar[],
  mandate: Mandate,
): string | null {
  if (price <= entryPrice * (1 - mandate.stopLossFraction)) {
    return `stop-loss hit at ${price.toFixed(2)} (entry ${entryPrice.toFixed(2)})`;
  }
  if (price >= entryPrice * (1 + mandate.takeProfitFraction)) {
    return `take-profit hit at ${price.toFixed(2)} (entry ${entryPrice.toFixed(2)})`;
  }
  const closes = bars.map((b) => b.close);
  const i = closes.length - 1;
  if (closes.length >= MIN_BARS) {
    const fast = ema(closes, 20)[i];
    const slow = ema(closes, 50)[i];
    if (fast < slow) return 'trend flip (EMA20 < EMA50)';
  }
  return null;
}
