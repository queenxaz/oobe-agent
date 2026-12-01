/**
 * Devnet-only portfolio reader.
 * Generates a FRESH devnet keypair on first run (data/devnet-keypair.json,
 * gitignored) and uses it ONLY for devnet balance reads. Mainnet is never
 * touched and no user wallet or key is ever used.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Connection, Keypair, LAMPORTS_PER_SOL, PublicKey } from '@solana/web3.js';
import { DEVNET_RPC_URL } from './config.js';

const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const KEYPAIR_PATH = join(DATA_DIR, 'devnet-keypair.json');

export function getOrCreateDevnetKeypair(): Keypair {
  mkdirSync(DATA_DIR, { recursive: true });
  if (existsSync(KEYPAIR_PATH)) {
    const secret = JSON.parse(readFileSync(KEYPAIR_PATH, 'utf8')) as number[];
    return Keypair.fromSecretKey(Uint8Array.from(secret));
  }
  const kp = Keypair.generate();
  writeFileSync(KEYPAIR_PATH, JSON.stringify(Array.from(kp.secretKey)));
  return kp;
}

export interface DevnetPortfolio {
  wallet: string;
  solBalance: number;
  network: 'devnet';
}

/** Read the agent's devnet SOL balance (public RPC, no key needed). */
export async function readDevnetPortfolio(): Promise<DevnetPortfolio> {
  const kp = getOrCreateDevnetKeypair();
  const conn = new Connection(DEVNET_RPC_URL, 'confirmed');
  const lamports = await conn.getBalance(new PublicKey(kp.publicKey));
  return {
    wallet: kp.publicKey.toBase58(),
    solBalance: lamports / LAMPORTS_PER_SOL,
    network: 'devnet',
  };
}
