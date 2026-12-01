/**
 * Price providers. All free, no API keys.
 * Primary: CoinGecko public API (no key, rate-limited — fine for 60s polls).
 * Secondary: OOBE SAP MCP hosted free price tools (pyth_getPrice /
 * coingecko_getTokenPrice) via the MCP client in sap.ts.
 * Jupiter price API v2 returned 404 from this environment, so it is kept as
 * an optional best-effort probe only.
 */
import type { Bar } from './indicators.js';

const CG = 'https://api.coingecko.com/api/v3';

async function fetchJson(url: string, timeoutMs = 12_000): Promise<unknown> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
    return (await res.json()) as unknown;
  } finally {
    clearTimeout(t);
  }
}

/** Current SOL price in USD from CoinGecko. */
export async function getSolPriceCoingecko(): Promise<number> {
  const data = (await fetchJson(`${CG}/simple/price?ids=solana&vs_currencies=usd`)) as {
    solana?: { usd?: number };
  };
  const price = data?.solana?.usd;
  if (typeof price !== 'number' || price <= 0) throw new Error('CoinGecko returned no SOL price');
  return price;
}

/** Best-effort Jupiter v2 price probe (404 in this sandbox on 2026-12-01). */
export async function getSolPriceJupiter(): Promise<number> {
  const data = (await fetchJson(
    'https://api.jup.ag/price/v2?ids=So11111111111111111111111111111111111111112',
  )) as { data?: Record<string, { price?: number }> };
  const price = data?.data?.['So11111111111111111111111111111111111111112']?.price;
  if (typeof price !== 'number' || price <= 0) throw new Error('Jupiter returned no SOL price');
  return price;
}

/** SOL hourly OHLC bars from CoinGecko market_chart (public, no key). */
export async function getSolHourlyBars(days = 30): Promise<Bar[]> {
  const data = (await fetchJson(
    `${CG}/coins/solana/market_chart?vs_currency=usd&days=${days}&interval=hourly`,
  )) as { prices?: [number, number][] };
  const prices = data?.prices ?? [];
  if (prices.length < 10) throw new Error('CoinGecko returned too few price points');
  const bars: Bar[] = [];
  for (const [time, price] of prices) {
    const prev = bars[bars.length - 1];
    if (prev && time - prev.time < 3_500_000) {
      // Same hour bucket: update OHLC.
      prev.high = Math.max(prev.high, price);
      prev.low = Math.min(prev.low, price);
      prev.close = price;
    } else {
      bars.push({ open: price, high: price, low: price, close: price, time });
    }
  }
  return bars;
}

/** SOL daily closes (for the backtest). */
export async function getSolDailyCloses(days = 90): Promise<Bar[]> {
  const data = (await fetchJson(
    `${CG}/coins/solana/market_chart?vs_currency=usd&days=${days}&interval=daily`,
  )) as { prices?: [number, number][] };
  const prices = data?.prices ?? [];
  return prices.map(([time, price]) => ({ open: price, high: price, low: price, close: price, time }));
}
