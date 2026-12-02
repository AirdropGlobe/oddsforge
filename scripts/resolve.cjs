/**
 * Resolve a market and (optionally) claim winnings for a wallet.
 * Only the market's creator (authority) can resolve.
 * Usage:
 *   node resolve.cjs <builder|fleetIndex> <marketPda> <yes|no>
 *   node resolve.cjs claim <builder|fleetIndex> <marketPda>
 */
const { PublicKey } = require("@solana/web3.js");
const { builderKeypair, fleetKeypair, clientFor, readClient } = require("./lib.cjs");

(async () => {
  const args = process.argv.slice(2);
  if (args[0] === "claim") {
    const [, who, pdaStr] = args;
    const kp = who === "builder" ? builderKeypair() : fleetKeypair(Number(who));
    const client = clientFor(kp);
    const sig = await client.send.claimWinnings(new PublicKey(pdaStr));
    console.log(`CLAIM ${who} ${kp.publicKey.toBase58()} market ${pdaStr} sig ${sig}`);
    return;
  }
  const [who, pdaStr, side] = args;
  if (!who || !pdaStr || (side !== "yes" && side !== "no")) {
    console.log("usage: node resolve.cjs <builder|fleetIndex> <marketPda> <yes|no> | claim <who> <marketPda>");
    process.exit(1);
  }
  const kp = who === "builder" ? builderKeypair() : fleetKeypair(Number(who));
  const client = clientFor(kp);
  const m = await readClient.fetchMarket(new PublicKey(pdaStr));
  if (!m) throw new Error("market not found");
  console.log(`market authority ${m.authority.toBase58()} — signer ${kp.publicKey.toBase58()} resolved=${m.resolved} endTs=${m.endTs.toNumber()}`);
  const sig = await client.send.resolveMarket(new PublicKey(pdaStr), side);
  console.log(`RESOLVED ${pdaStr} -> ${side.toUpperCase()} sig ${sig}`);
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
