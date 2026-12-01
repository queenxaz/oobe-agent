/**
 * Paper-trading engine. Simulated fills only — no on-chain transactions,
 * no real funds. Every fill uses mid-price + slippage model and a taker fee.
 * State is serialisable to JSON so the dashboard and CLI can share it.
 */
import type { Mandate } from './config.js';

export interface Trade {
  id: number;
  side: 'BUY' | 'SELL';
  price: number;
  sizeSol: number;
  notionalUsdc: number;
  feeUsdc: number;
  time: number;
  reason: string;
  realizedPnlUsdc?: number;
}

export interface Position {
  sizeSol: number;
  entryPrice: number;
  entryTime: number;
}

export interface PaperState {
  cashUsdc: number;
  position: Position | null;
  trades: Trade[];
  equityCurve: { time: number; navUsdc: number }[];
  dayKey: string;
  dayStartNav: number;
  tradesToday: number;
  lastTradeTime: number;
  haltedUntilDay: string | null;
}

export function newPaperState(startingNavUsdc: number, now = Date.now()): PaperState {
  return {
    cashUsdc: startingNavUsdc,
    position: null,
    trades: [],
    equityCurve: [{ time: now, navUsdc: startingNavUsdc }],
    dayKey: new Date(now).toISOString().slice(0, 10),
    dayStartNav: startingNavUsdc,
    tradesToday: 0,
    lastTradeTime: 0,
    haltedUntilDay: null,
  };
}

export function navUsdc(state: PaperState, price: number): number {
  const pos = state.position ? state.position.sizeSol * price : 0;
  return state.cashUsdc + pos;
}

export interface GuardrailCheck {
  ok: boolean;
  reason?: string;
}

export function canTrade(state: PaperState, price: number, mandate: Mandate, now = Date.now()): GuardrailCheck {
  const today = new Date(now).toISOString().slice(0, 10);
  if (state.dayKey !== today) {
    state.dayKey = today;
    state.dayStartNav = navUsdc(state, price);
    state.tradesToday = 0;
    state.haltedUntilDay = null;
  }
  if (state.haltedUntilDay === today) {
    return { ok: false, reason: 'daily loss cap hit — trading halted for today' };
  }
  const nav = navUsdc(state, price);
  const dayPnl = nav - state.dayStartNav;
  if (dayPnl < -mandate.dailyLossCapFraction * state.dayStartNav) {
    state.haltedUntilDay = today;
    return { ok: false, reason: 'daily loss cap hit — trading halted for today' };
  }
  if (state.tradesToday >= mandate.maxTradesPerDay) {
    return { ok: false, reason: `max ${mandate.maxTradesPerDay} trades/day reached` };
  }
  if (now - state.lastTradeTime < mandate.cooldownMs) {
    return { ok: false, reason: 'cooldown between trades not elapsed' };
  }
  return { ok: true };
}

/** Open a long. Returns the recorded trade or null if blocked by size. */
export function buy(
  state: PaperState,
  price: number,
  sizeSol: number,
  reason: string,
  mandate: Mandate,
  now = Date.now(),
): Trade | null {
  const fillPrice = price * (1 + mandate.slippageFraction);
  const notional = fillPrice * sizeSol;
  const fee = notional * mandate.feeFraction;
  const cost = notional + fee;
  if (cost > state.cashUsdc) return null;
  state.cashUsdc -= cost;
  const prev = state.position;
  state.position = {
    sizeSol: (prev?.sizeSol ?? 0) + sizeSol,
    entryPrice: prev
      ? (prev.entryPrice * prev.sizeSol + fillPrice * sizeSol) / (prev.sizeSol + sizeSol)
      : fillPrice,
    entryTime: prev?.entryTime ?? now,
  };
  const trade: Trade = {
    id: state.trades.length + 1,
    side: 'BUY',
    price: fillPrice,
    sizeSol,
    notionalUsdc: notional,
    feeUsdc: fee,
    time: now,
    reason,
  };
  state.trades.push(trade);
  state.tradesToday += 1;
  state.lastTradeTime = now;
  return trade;
}

/** Close the full long position. Returns the recorded trade or null. */
export function sellAll(
  state: PaperState,
  price: number,
  reason: string,
  mandate: Mandate,
  now = Date.now(),
): Trade | null {
  const pos = state.position;
  if (!pos || pos.sizeSol <= 0) return null;
  const fillPrice = price * (1 - mandate.slippageFraction);
  const proceeds = fillPrice * pos.sizeSol;
  const fee = proceeds * mandate.feeFraction;
  const realized = proceeds - fee - pos.entryPrice * pos.sizeSol;
  state.cashUsdc += proceeds - fee;
  state.position = null;
  const trade: Trade = {
    id: state.trades.length + 1,
    side: 'SELL',
    price: fillPrice,
    sizeSol: pos.sizeSol,
    notionalUsdc: proceeds,
    feeUsdc: fee,
    time: now,
    reason,
    realizedPnlUsdc: realized,
  };
  state.trades.push(trade);
  state.tradesToday += 1;
  state.lastTradeTime = now;
  return trade;
}

export function recordEquity(state: PaperState, price: number, now = Date.now()): void {
  state.equityCurve.push({ time: now, navUsdc: navUsdc(state, price) });
  if (state.equityCurve.length > 5000) state.equityCurve.splice(0, state.equityCurve.length - 5000);
}

export interface Performance {
  startingNav: number;
  nav: number;
  totalReturnPct: number;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  realizedPnlUsdc: number;
  feesPaidUsdc: number;
  maxDrawdownPct: number;
  profitFactor: number | null;
}

export function performance(state: PaperState, price: number): Performance {
  const start = state.equityCurve[0]?.navUsdc ?? state.cashUsdc;
  const nav = navUsdc(state, price);
  const sells = state.trades.filter((t) => t.side === 'SELL' && t.realizedPnlUsdc !== undefined);
  const wins = sells.filter((t) => (t.realizedPnlUsdc ?? 0) > 0).length;
  const losses = sells.filter((t) => (t.realizedPnlUsdc ?? 0) <= 0).length;
  const realized = sells.reduce((s, t) => s + (t.realizedPnlUsdc ?? 0), 0);
  const fees = state.trades.reduce((s, t) => s + t.feeUsdc, 0);
  let peak = -Infinity;
  let maxDd = 0;
  for (const p of state.equityCurve) {
    if (p.navUsdc > peak) peak = p.navUsdc;
    if (peak > 0) maxDd = Math.max(maxDd, (peak - p.navUsdc) / peak);
  }
  const grossWin = sells.filter((t) => (t.realizedPnlUsdc ?? 0) > 0).reduce((s, t) => s + (t.realizedPnlUsdc ?? 0), 0);
  const grossLoss = Math.abs(sells.filter((t) => (t.realizedPnlUsdc ?? 0) <= 0).reduce((s, t) => s + (t.realizedPnlUsdc ?? 0), 0));
  return {
    startingNav: start,
    nav,
    totalReturnPct: ((nav - start) / start) * 100,
    trades: state.trades.length,
    wins,
    losses,
    winRatePct: sells.length ? (wins / sells.length) * 100 : 0,
    realizedPnlUsdc: realized,
    feesPaidUsdc: fees,
    maxDrawdownPct: maxDd * 100,
    profitFactor: grossLoss > 0 ? grossWin / grossLoss : grossWin > 0 ? Infinity : null,
  };
}
