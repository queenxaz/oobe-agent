import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  newPaperState,
  buy,
  sellAll,
  navUsdc,
  canTrade,
  performance,
  recordEquity,
} from '../src/paper.js';
import { DEFAULT_MANDATE } from '../src/config.js';

const M = { ...DEFAULT_MANDATE, cooldownMs: 0 };

describe('paper engine', () => {
  it('buy reduces cash and opens a position; sell closes with PnL', () => {
    const s = newPaperState(10_000, 1_000_000);
    const t = buy(s, 100, 10, 'test', M, 1_000_000);
    assert.ok(t);
    assert.ok(s.cashUsdc < 10_000);
    assert.equal(s.position?.sizeSol, 10);
    const navBefore = navUsdc(s, 100);
    const sell = sellAll(s, 110, 'test exit', M, 2_000_000);
    assert.ok(sell);
    assert.ok((sell.realizedPnlUsdc ?? 0) > 0);
    assert.equal(s.position, null);
    assert.ok(navUsdc(s, 110) > navBefore);
  });

  it('buy is rejected when cash is insufficient', () => {
    const s = newPaperState(100, 1_000_000);
    const t = buy(s, 100, 50, 'too big', M, 1_000_000);
    assert.equal(t, null);
    assert.equal(s.position, null);
  });

  it('daily loss cap halts trading', () => {
    const s = newPaperState(10_000, 1_000_000);
    buy(s, 100, 25, 'test', M, 1_000_000);
    // Price crashes 20% => NAV ~$9,500 vs day start $10,000 => -5% < -3% cap.
    const check = canTrade(s, 80, M, 1_000_000);
    assert.equal(check.ok, false);
    assert.match(check.reason ?? '', /loss cap/);
  });

  it('max trades per day is enforced', () => {
    const s = newPaperState(10_000, 1_000_000);
    s.tradesToday = DEFAULT_MANDATE.maxTradesPerDay;
    const check = canTrade(s, 100, M, 1_000_000);
    assert.equal(check.ok, false);
    assert.match(check.reason ?? '', /max .* trades/);
  });

  it('performance metrics are consistent', () => {
    const s = newPaperState(10_000, 1_000_000);
    buy(s, 100, 10, 't1', M, 1_000_000);
    sellAll(s, 110, 't1 exit', M, 2_000_000);
    buy(s, 110, 10, 't2', M, 3_000_000);
    sellAll(s, 100, 't2 exit', M, 4_000_000);
    recordEquity(s, 100, 4_000_000);
    const p = performance(s, 100);
    assert.equal(p.trades, 4);
    assert.equal(p.wins, 1);
    assert.equal(p.losses, 1);
    assert.equal(p.winRatePct, 50);
    assert.ok(p.feesPaidUsdc > 0);
    assert.ok(p.maxDrawdownPct >= 0);
  });
});
