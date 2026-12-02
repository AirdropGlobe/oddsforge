/**
 * Traction stats for OddsForge markets: per market, count transactions,
 * unique fee payers (proxy for users), and list recent signatures.
 * Usage: node stats.cjs
 */
const { PublicKey } = require("@solana/web3.js");
const { connection, loadManifest } = require("./lib.cjs");

(async () => {
  const manifest = loadManifest();
  let totalTxs = 0;
  const users = new Set();
  for (const m of manifest.markets) {
    const pda = new PublicKey(m.pda);
    const sigs = await connection.getSignaturesForAddress(pda, { limit: 1000 }).catch(() => []);
    const ok = sigs.filter((s) => !s.err);
    totalTxs += ok.length;
    // sample up to 25 txs per market for unique signers (RPC-friendly)
    for (const s of ok.slice(0, 25)) {
      const tx = await connection.getTransaction(s.signature, { maxSupportedTransactionVersion: 0 }).catch(() => null);
      const keys = tx?.transaction?.message?.staticAccountKeys ?? tx?.transaction?.message?.accountKeys ?? [];
      if (keys.length) users.add(keys[0].toBase58());
    }
    console.log(`${m.kind} "${m.name}" ${m.pda} txs=${ok.length} latest=${ok[0]?.signature ?? "-"}`);
  }
  console.log(`TOTAL market txs: ${totalTxs} · unique signers (sampled): ${users.size}`);
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
