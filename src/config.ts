/**
 * Mandate (guardrail) configuration for the OOBE agent.
 * Mirrors the Steve Capital mandate concept: programmable risk controls
 * that bound every action the agent may take. All values are paper-trading
 * limits over a virtual portfolio — no real funds move.
 */
export interface Mandate {
  /** Virtual starting capital in USDC. */
  startingNavUsdc: number;
  /** Max fraction of NAV in a single position (0.25 = 25%). */
  maxPositionFraction: number;
  /** Fraction of NAV risked per trade (1% => stop distance sized). */
  riskPerTradeFraction: number;
  /** Stop-loss distance from entry, as a fraction of entry price. */
  stopLossFraction: number;
  /** Take-profit distance from entry, as a fraction of entry price. */
  takeProfitFraction: number;
  /** Daily loss cap as a fraction of NAV — hit it and trading halts for the day. */
  dailyLossCapFraction: number;
  /** Max paper trades per UTC day. */
  maxTradesPerDay: number;
  /** Cooldown between trades, in milliseconds. */
  cooldownMs: number;
  /** Simulated taker fee per trade (fraction of notional). */
  feeFraction: number;
  /** Simulated slippage per fill (fraction of price). */
  slippageFraction: number;
  /** Poll interval for the live loop, in milliseconds. */
  pollIntervalMs: number;
}

export const DEFAULT_MANDATE: Mandate = {
  startingNavUsdc: 10_000,
  maxPositionFraction: 0.25,
  riskPerTradeFraction: 0.01,
  stopLossFraction: 0.04,
  takeProfitFraction: 0.08,
  dailyLossCapFraction: 0.03,
  maxTradesPerDay: 6,
  cooldownMs: 5 * 60 * 1000,
  feeFraction: 0.001,
  slippageFraction: 0.001,
  pollIntervalMs: 60_000,
};

export const SOL_MINT = 'So11111111111111111111111111111111111111112';
export const USDC_MINT = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';

/** OOBE SAP MCP hosted endpoint (free read tools need no key). */
export const SAP_MCP_URL = 'https://mcp.sap.oobeprotocol.ai/mcp';
export const SAP_TOOL_CATALOG_URL = 'https://mcp.sap.oobeprotocol.ai/tool-catalog.json';

/** Solana devnet RPC (public, no key). Mainnet is never touched. */
export const DEVNET_RPC_URL = 'https://api.devnet.solana.com';
