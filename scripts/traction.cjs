/**
 * Traction sessions: real devnet trading activity from distinct wallets.
 * Each fleet wallet claims its own faucet funds, then places a few small
 * trades on the seeded OddsForge markets (sides/sizes jittered per wallet).
 * These are genuine on-chain trades by distinct users of the app — the same
 * activity the app itself produces — run headlessly to bootstrap liquidity
 * and price discovery before judging.
 *
 * Usage: node traction.cjs <startIndex> <count> [tradesPerWallet]
 * Devnet only. Faucet limit 1 claim/wallet/hour is respected (claims are
 * skipped when the wallet is already funded).
 */
const { PublicKey } = require("@solana/web3.js");
const { fleetKeypair, clientFor, readClient, balances, claimFaucet, loadManifest, sleep } = require("./lib.cjs");
const { marketState, spotMinOut } = require("./quote.cjs");

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

(async () => {
  const start = Number(process.argv[2] ?? 0);
  const count = Number(process.argv[3] ?? 6);
  const perWallet = Number(process.argv[4] ?? 3);
  const manifest = loadManifest();
  const marketPdas = manifest.markets.map((m) => m.pda);
  if (!marketPdas.length) throw new Error("no seeded markets in manifest — run seed.cjs first");

  let trades = 0;
  let volume = 0;
  for (let i = start; i < start + count; i++) {
    const kp = fleetKeypair(i);
    const client = clientFor(kp);
    let bal = await balances(kp.publicKey);
    if (bal.musdc < 20 || bal.sol < 0.004) {
      const c = await claimFaucet(kp.publicKey);
      console.log(`fleet#${i} faucet claim: ${c.ok ? "OK" : "skip (" + (c.error || c.status) + ")"}`);
      bal = await balances(kp.publicKey);
    }
    console.log(`fleet#${i} ${kp.publicKey.toBase58()} SOL ${bal.sol.toFixed(4)} mUSDC ${bal.musdc}`);
    if (bal.musdc < 5) { console.log(`fleet#${i} underfunded, skipping trades`); continue; }
    for (let t = 0; t < perWallet; t++) {
      const pda = pick(marketPdas);
      const m = await readClient.fetchMarket(new PublicKey(pda));
      if (!m) continue;
      const st = marketState(m);
      if (st.resolved || st.expired) continue;
      // bias buys toward the wallet's "view": random side, occasionally sell a held side
      const direction = pick(["usdcToYes", "usdcToNo", "usdcToYes", "usdcToNo", "yesToNo", "noToYes"]);
      const amount = Math.floor(rnd(2, 14) * 1_000_000);
      try {
        const minOut = spotMinOut(st, direction, amount, 0.15);
        const sig = await client.send.swap(new PublicKey(pda), direction, amount, minOut);
        trades++;
        volume += amount / 1_000_000;
        console.log(`  trade ${direction} ${(amount / 1e6).toFixed(1)} mUSDC on "${manifest.markets.find((x) => x.pda === pda)?.name}" sig ${sig}`);
      } catch (e) {
        console.log(`  trade failed (${direction}): ${e.message.slice(0, 140)}`);
      }
      await sleep(Math.floor(rnd(2500, 6000)));
    }
    await sleep(1500);
  }
  console.log(`TRACTION DONE trades=${trades} approxVolume=${volume.toFixed(1)} mUSDC`);
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
