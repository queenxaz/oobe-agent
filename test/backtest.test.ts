import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { runBacktest } from '../src/backtest.js';
import { DEFAULT_MANDATE } from '../src/config.js';
import type { Bar } from '../src/indicators.js';

function barsFromCloses(closes: number[]): Bar[] {
  return closes.map((c, i) => ({ open: c, high: c * 1.01, low: c * 0.99, close: c, time: i * 86_400_000 }));
}

describe('runBacktest', () => {
  it('runs a full series and reports consistent numbers', () => {
    const closes: number[] = [];
    let p = 100;
    for (let i = 0; i < 120; i++) {
      p *= 1 + 0.002 * Math.sin(i / 5) + 0.001;
      closes.push(p);
    }
    const r = runBacktest(barsFromCloses(closes), DEFAULT_MANDATE);
    assert.equal(r.bars, 120);
    assert.ok(r.finalNavUsdc > 0);
    assert.ok(r.trades >= 0);
    assert.ok(r.maxDrawdownPct >= 0);
    assert.ok(Number.isFinite(r.strategyReturnPct));
    // Buy-and-hold cross-check.
    const bh = ((closes[119] - closes[0]) / closes[0]) * 100;
    assert.ok(Math.abs(r.buyHoldReturnPct - bh) < 0.01);
  });

  it('makes no trades on a flat series', () => {
    const closes = Array.from({ length: 120 }, () => 100);
    const r = runBacktest(barsFromCloses(closes), DEFAULT_MANDATE);
    assert.equal(r.trades, 0);
    assert.ok(Math.abs(r.strategyReturnPct) < 0.01);
  });

  it('respects the position cap in every trade', () => {
    const closes: number[] = [];
    let p = 100;
    for (let i = 0; i < 120; i++) {
      p *= 1.005;
      closes.push(p);
    }
    const r = runBacktest(barsFromCloses(closes), DEFAULT_MANDATE);
    for (const t of r.tradeLog) {
      if (t.side === 'BUY') {
        assert.ok(t.notionalUsdc <= DEFAULT_MANDATE.startingNavUsdc * DEFAULT_MANDATE.maxPositionFraction * 1.02);
      }
    }
  });
});
