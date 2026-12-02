/**
 * One-off trade from a wallet on a market, with a spot-based slippage bound.
 * Usage:
 *   node trade.cjs <builder|fleetIndex> <marketPda> <direction> <amountHuman>
 * direction: usdcToYes | usdcToNo | yesToUsdc | noToUsdc | yesToNo | noToYes
 */
const { PublicKey } = require("@solana/web3.js");
const { builderKeypair, fleetKeypair, clientFor, readClient } = require("./lib.cjs");
const { marketState, spotMinOut } = require("./quote.cjs");

(async () => {
  const [who, pdaStr, direction, amountStr] = process.argv.slice(2);
  if (!who || !pdaStr || !direction || !amountStr) {
    console.log("usage: node trade.cjs <builder|fleetIndex> <marketPda> <direction> <amountHuman>");
    process.exit(1);
  }
  const kp = who === "builder" ? builderKeypair() : fleetKeypair(Number(who));
  const client = clientFor(kp);
  const market = new PublicKey(pdaStr);
  const m = await readClient.fetchMarket(market);
  if (!m) throw new Error("market not found: " + pdaStr);
  const st = marketState(m);
  if (st.resolved || st.expired) throw new Error("market resolved/expired");
  const amountRaw = Math.floor(parseFloat(amountStr) * 1_000_000);
  const minOut = spotMinOut(st, direction, amountRaw);
  const sig = await client.send.swap(market, direction, amountRaw, minOut);
  console.log(`TRADE ${who} ${kp.publicKey.toBase58()} ${direction} ${amountStr} on ${pdaStr} (spot YES ${(st.price * 100).toFixed(1)}%) sig ${sig}`);
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
