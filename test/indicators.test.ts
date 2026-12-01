import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ema, rsi, atr, type Bar } from '../src/indicators.js';

describe('ema', () => {
  it('tracks a rising series and stays between min and max', () => {
    const out = ema([10, 11, 12, 13, 14, 15], 3);
    assert.equal(out.length, 6);
    assert.ok(out[5] > 13 && out[5] <= 15);
    assert.ok(out[5] > out[4]);
  });
  it('returns empty for empty input', () => {
    assert.deepEqual(ema([], 5), []);
  });
});

describe('rsi', () => {
  it('is 100 for an all-up series and near 0 for all-down', () => {
    const up = Array.from({ length: 20 }, (_, i) => 100 + i);
    const down = Array.from({ length: 20 }, (_, i) => 100 - i);
    const rUp = rsi(up, 14);
    const rDown = rsi(down, 14);
    assert.equal(rUp[19], 100);
    assert.ok(rDown[19] < 1);
  });
  it('is NaN before enough data', () => {
    const out = rsi([1, 2, 3], 14);
    assert.ok(out.every((v) => Number.isNaN(v)));
  });
});

describe('atr', () => {
  it('is positive for volatile bars', () => {
    const bars: Bar[] = Array.from({ length: 20 }, (_, i) => ({
      open: 100 + i,
      high: 102 + i,
      low: 99 + i,
      close: 101 + i,
      time: i,
    }));
    const out = atr(bars, 14);
    assert.ok(out[19] > 0);
  });
});
