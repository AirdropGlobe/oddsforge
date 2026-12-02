/**
 * Seed the OddsForge launch markets from the builder wallet and record them
 * in the manifest (scripts/markets.json + the app's manifest.json).
 * Usage: node seed.cjs [binaries|group|all]   (default: all)
 * Idempotent-ish: skips a market whose name already exists in the manifest.
 */
const { builderKeypair, clientFor, balances, loadManifest, saveManifest } = require("./lib.cjs");

const BINARIES = [
  { name: "Will SOL close above $250 on Dec 31, 2026?", durationSecs: 5 * 86400, initialPriceBps: 4200, depositUsdc: 150 },
  { name: "Will BTC top $200k before Jan 1, 2027?", durationSecs: 5 * 86400, initialPriceBps: 1800, depositUsdc: 150 },
  { name: "Will the pm-AMM Spark bounty have 10+ entries?", durationSecs: 4 * 86400, initialPriceBps: 6500, depositUsdc: 120 },
  { name: "Will it rain in Jakarta on Dec 25, 2026?", durationSecs: 5 * 86400, initialPriceBps: 5500, depositUsdc: 100 },
];

const GROUP = {
  name: "Which finalist wins the Solana Perps & PM hackathon?",
  legNames: ["Team Perps", "Team Prediction", "Team Infra", "Team Consumer"],
  durationSecs: 5 * 86400,
  budgetPerLegUsdc: 60,
};

(async () => {
  const which = process.argv[2] || "all";
  const kp = builderKeypair();
  const client = clientFor(kp);
  const bal = await balances(kp.publicKey);
  console.log(`builder ${kp.publicKey.toBase58()} SOL ${bal.sol.toFixed(4)} mUSDC ${bal.musdc}`);
  const manifest = loadManifest();
  manifest.builder = kp.publicKey.toBase58();

  if (which === "binaries" || which === "all") {
    for (const b of BINARIES) {
      if (manifest.markets.some((m) => m.name === b.name)) {
        console.log("skip (already seeded):", b.name);
        continue;
      }
      const r = await client.send.createMarket(b);
      console.log(`CREATED market id ${r.marketId} pda ${r.marketPda} sig ${r.signature} — ${b.name}`);
      manifest.markets.push({ kind: "binary", id: r.marketId, pda: r.marketPda, name: b.name, createSig: r.signature });
      saveManifest(manifest);
    }
  }

  if (which === "group" || which === "all") {
    if (manifest.groups.some((g) => g.name === GROUP.name)) {
      console.log("skip (already seeded):", GROUP.name);
    } else {
      const r = await client.flows.createGroup(GROUP, (label, step) => console.log("  group step", step, label));
      console.log(`CREATED group id ${r.groupId} pda ${r.groupPda} legs ${r.legMarketIds.join(",")}`);
      // resolve leg PDAs from the group account
      const g = await client.fetchGroup(r.groupPda);
      const legs = g.legs.map((p) => p.toBase58());
      manifest.groups.push({ id: r.groupId, pda: r.groupPda, name: GROUP.name, legMarketIds: r.legMarketIds, legs });
      for (let i = 0; i < legs.length; i++) {
        manifest.markets.push({ kind: "group-leg", group: r.groupPda, legIndex: i, id: r.legMarketIds[i], pda: legs[i], name: GROUP.legNames[i] });
      }
      saveManifest(manifest);
    }
  }

  const after = await balances(kp.publicKey);
  console.log(`builder after: SOL ${after.sol.toFixed(4)} mUSDC ${after.musdc}`);
  console.log("manifest:", JSON.stringify(manifest, null, 2));
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
