import { Connection, PublicKey } from "@solana/web3.js";
import { PmAmmClient, type GroupMarketAccount, type MarketAccount } from "@pm-amm/sdk";
import { poolValue } from "@pm-amm/sdk/math";
import { getAssociatedTokenAddressSync } from "@solana/spl-token";
import { MUSDC_MINT, PROGRAM_ID, RPC_URL } from "./config";
import { marketState, type MarketState } from "./pm-amm-helpers";

export const readConnection = new Connection(RPC_URL, "confirmed");
export const readClient = PmAmmClient.readOnly(readConnection, PROGRAM_ID, MUSDC_MINT);

export function decodeName(name: number[] | Uint8Array): string {
  const bytes = Uint8Array.from(name as number[]).filter((b) => b !== 0);
  try {
    return new TextDecoder().decode(bytes);
  } catch {
    return "(unnamed market)";
  }
}

export interface MarketView {
  pda: PublicKey;
  account: MarketAccount;
  name: string;
  state: MarketState;
  poolValueUsdc: number;
  authority: string;
  group: string | null;
}

export function toView(pda: PublicKey, account: MarketAccount): MarketView {
  const state = marketState(account);
  return {
    pda,
    account,
    name: decodeName(account.name),
    state,
    poolValueUsdc: poolValue(state.price, state.lEff) / 1_000_000,
    authority: account.authority.toBase58(),
    group: account.group?.toBase58?.() ?? null,
  };
}

export async function fetchAllMarketViews(): Promise<MarketView[]> {
  const all = await readClient.fetchAllMarkets(443);
  return all.map((m) => toView(m.publicKey, m.account));
}

export interface GroupView {
  pda: PublicKey;
  account: GroupMarketAccount;
  name: string;
  legs: (MarketView | null)[];
  /** Sum of leg YES prices; 1.0 = perfectly coherent. */
  sumPrices: number;
  driftPct: number;
}

export async function fetchAllGroupViews(marketsByPda: Map<string, MarketView>): Promise<GroupView[]> {
  const groups = await readClient.fetchAllGroups();
  return groups.map((g) => {
    const legs = g.account.legs.map((leg) => marketsByPda.get(leg.toBase58()) ?? null);
    const prices = legs.map((l) => (l ? l.state.price : 0));
    const sum = prices.reduce((a, b) => a + b, 0);
    return {
      pda: g.publicKey,
      account: g.account,
      name: decodeName(g.account.name),
      legs,
      sumPrices: sum,
      driftPct: (sum - 1) * 100,
    };
  });
}

/** YES/NO/mUSDC balances for `owner` on one market, via batched account reads. */
export async function fetchPositions(
  connection: Connection,
  owner: PublicKey,
  views: MarketView[],
): Promise<Map<string, { yes: number; no: number }>> {
  const atas: PublicKey[] = [];
  for (const v of views) {
    atas.push(getAssociatedTokenAddressSync(v.account.yesMint, owner));
    atas.push(getAssociatedTokenAddressSync(v.account.noMint, owner));
  }
  const out = new Map<string, { yes: number; no: number }>();
  const CHUNK = 100;
  for (let i = 0; i < atas.length; i += CHUNK) {
    const slice = atas.slice(i, i + CHUNK);
    const infos = await connection.getMultipleAccountsInfo(slice);
    infos.forEach((info, j) => {
      const view = views[Math.floor((i + j) / 2)];
      const isYes = (i + j) % 2 === 0;
      let amount = 0;
      if (info && info.data.length >= 72) {
        const raw = info.data.readBigUInt64LE(64);
        amount = Number(raw) / 1_000_000;
      }
      const cur = out.get(view.pda.toBase58()) ?? { yes: 0, no: 0 };
      if (isYes) cur.yes = amount;
      else cur.no = amount;
      out.set(view.pda.toBase58(), cur);
    });
  }
  return out;
}

export function fmtUsd(n: number): string {
  return n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function fmtTimeLeft(secs: number): string {
  if (secs <= 0) return "ended";
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const m = Math.floor((secs % 3600) / 60);
  if (d > 0) return `${d}d ${h}h left`;
  if (h > 0) return `${h}h ${m}m left`;
  return `${m}m left`;
}
