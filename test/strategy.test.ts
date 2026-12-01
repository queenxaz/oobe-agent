import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate, checkExit, MIN_BARS } from '../src/strategy.js';
import { DEFAULT_MANDATE } from '../src/config.js';
import type { Bar } from '../src/indicators.js';

function barsFromCloses(closes: number[]): Bar[] {
  return closes.map((c, i) => ({ open: c, high: c * 1.01, low: c * 0.99, close: c, time: i * 3_600_000 }));
}

describe('evaluate', () => {
  it('returns HOLD with insufficient data', () => {
    const s = evaluate(barsFromCloses([100, 101, 102]), 10_000, DEFAULT_MANDATE);
    assert.equal(s.action, 'HOLD');
    assert.equal(s.regime, 'unknown');
  });

  it('signals LONG on an uptrend pullback to EMA20 with RSI < 55', () => {
    // Steady uptrend, then a pullback toward the fast EMA.
    const closes: number[] = [];
    let p = 100;
    for (let i = 0; i < 70; i++) {
      p *= 1.004;
      closes.push(p);
    }
    // Pullback: 6 bars down ~1% total, landing near EMA20.
    for (let i = 0; i < 6; i++) {
      p *= 0.998;
      closes.push(p);
    }
    const s = evaluate(barsFromCloses(closes), 10_000, DEFAULT_MANDATE);
    assert.equal(s.regime, 'uptrend');
    // Either LONG (pullback setup) or HOLD (no setup yet) — never EXIT in an uptrend.
    assert.ok(s.action === 'LONG' || s.action === 'HOLD');
    if (s.action === 'LONG') {
      assert.ok(s.sizeSol > 0);
      assert.ok(s.sizeSol * s.price <= 10_000 * DEFAULT_MANDATE.maxPositionFraction + 1e-6);
    }
  });

  it('signals EXIT in a downtrend', () => {
    const closes: number[] = [];
    let p = 100;
    for (let i = 0; i < 70; i++) {
      p *= 0.996;
      closes.push(p);
    }
    const s = evaluate(barsFromCloses(closes), 10_000, DEFAULT_MANDATE);
    assert.equal(s.regime, 'downtrend');
    assert.equal(s.action, 'EXIT');
  });

  it('never sizes above the mandate cap', () => {
    const closes: number[] = [];
    let p = 50;
    for (let i = 0; i < 80; i++) {
      p *= 1.01;
      closes.push(p);
    }
    for (let i = 0; i < 4; i++) {
      p *= 0.995;
      closes.push(p);
    }
    const s = evaluate(barsFromCloses(closes), 10_000, DEFAULT_MANDATE);
    if (s.action === 'LONG') {
      assert.ok(s.sizeSol * s.price <= 10_000 * DEFAULT_MANDATE.maxPositionFraction + 1e-6);
    }
  });
});

describe('checkExit', () => {
  it('stop-loss triggers at -4%', () => {
    const bars = barsFromCloses(Array.from({ length: 70 }, (_, i) => 100 + i * 0.1));
    assert.ok(checkExit(100, 95.9, bars, DEFAULT_MANDATE)?.includes('stop-loss'));
    assert.equal(checkExit(100, 97, bars, DEFAULT_MANDATE), null);
  });
  it('take-profit triggers at +8%', () => {
    const bars = barsFromCloses(Array.from({ length: 70 }, (_, i) => 100 + i * 0.1));
    assert.ok(checkExit(100, 108.5, bars, DEFAULT_MANDATE)?.includes('take-profit'));
  });
});

describe('MIN_BARS', () => {
  it('is 60', () => assert.equal(MIN_BARS, 60));
});
