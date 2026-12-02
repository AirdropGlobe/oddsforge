/**
 * OddsForge coherence keeper.
 *
 * The pm-AMM forces multi-outcome legs to sum to 100% only at seeding and at
 * resolution; in between, prices drift. This keeper watches every group in
 * the manifest and, when |sum - 1| exceeds a threshold, trades the most
 * mispriced legs back toward parity from the builder wallet:
 *   sum > 1  → sell the most overpriced leg's YES (or buy its NO)
 *   sum < 1  → buy YES on the most underpriced leg
 * It also accrues every live OddsForge market each pass so stored reserves
 * stay fresh for traders' quotes.
 *
 * Usage: node keeper.cjs [--once] [--threshold 0.03] [--size 8] [--interval 120]
 * Runs as a loop unless --once. Devnet only; bounded trade size.
 */
const { PublicKey } = require("@solana/web3.js");
const { builderKeypair, clientFor, readClient, loadManifest, sleep } = require("./lib.cjs");
const { marketState } = require("./quote.cjs");
const { marketStateExact, quoteSwapExact, minOutputExact } = require("./exact-quote.cjs");

const args = process.argv.slice(2);
const ONCE = args.includes("--once");
const THRESHOLD = Number(args[args.indexOf("--threshold") + 1]) || 0.03;
const SIZE = Number(args[args.indexOf("--size") + 1]) || 8; // mUSDC per rebalance trade
const INTERVAL = (Number(args[args.indexOf("--interval") + 1]) || 120) * 1000;

const kp = builderKeypair();
const client = clientFor(kp);

async function pass(round) {
  const manifest = loadManifest();
  const ts = new Date().toISOString();
  // accrue live markets (keeps quotes honest)
  for (const mkt of manifest.markets) {
    try {
      const m = await readClient.fetchMarket(new PublicKey(mkt.pda));
      if (m && !m.resolved) {
        const st = marketState(m);
        if (!st.expired) await client.send.accrue(new PublicKey(mkt.pda)).catch(() => {});
      }
    } catch { /* keep going */ }
  }
  for (const g of manifest.groups) {
    const group = await readClient.fetchGroup(new PublicKey(g.pda)).catch(() => null);
    if (!group || group.resolved) continue;
    const legs = [];
    for (const legPda of g.legs) {
      const m = await readClient.fetchMarket(new PublicKey(legPda));
      if (!m) continue;
      legs.push({ pda: legPda, m, st: marketStateExact(m) });
    }
    if (!legs.length) continue;
    const sum = legs.reduce((a, l) => a + l.st.price, 0);
    const drift = sum - 1;
    console.log(`[${ts}] round ${round} group "${g.name}" legs=${legs.length} sum=${(sum * 100).toFixed(1)}% drift=${(drift * 100).toFixed(1)}%`);
    if (Math.abs(drift) < THRESHOLD) continue;
    // fair share per leg if coherent: scale factor 1/sum
    const target = legs.map((l) => l.st.price / sum);
    let idx = 0;
    let worst = 0;
    legs.forEach((l, i) => {
      const d = Math.abs(l.st.price - target[i]);
      if (d > worst) { worst = d; idx = i; }
    });
    const leg = legs[idx];
    const amountRaw = Math.floor(SIZE * 1_000_000);
    let direction;
    if (drift > 0) {
      // overpriced overall: push the most overpriced leg down — buy NO (cheaper than selling YES we may not hold)
      direction = leg.st.price > target[idx] ? "usdcToNo" : "usdcToYes";
    } else {
      direction = leg.st.price < target[idx] ? "usdcToYes" : "usdcToNo";
    }
    try {
      const minOut = minOutputExact(quoteSwapExact(leg.m, direction, amountRaw), 100);
      const sig = await client.send.swap(new PublicKey(leg.pda), direction, amountRaw, minOut);
      console.log(`  REBALANCE leg ${idx} ${direction} ${SIZE} mUSDC sig ${sig}`);
    } catch (e) {
      console.log(`  rebalance failed: ${e.message.slice(0, 160)}`);
    }
  }
}

(async () => {
  let round = 0;
  for (;;) {
    round++;
    try {
      await pass(round);
    } catch (e) {
      console.log("keeper pass error:", e.message.slice(0, 200));
    }
    if (ONCE) break;
    await sleep(INTERVAL);
  }
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
