/**
 * Consolidate part of the fleet wallets' devnet SOL drips to the builder
 * wallet (market creation rent is ~0.04 SOL per market; each faucet claim
 * only drips 0.02). Senders keep a floor for their own trade fees.
 * Usage: node topup.cjs <amountSol> <fleetIndex...>
 * Devnet play money only.
 */
require("./confirm-patch.cjs");
const { SystemProgram, Transaction } = require("@solana/web3.js");
const { connection, builderKeypair, fleetKeypair, balances } = require("./lib.cjs");

(async () => {
  const amount = parseFloat(process.argv[2]);
  const idxs = process.argv.slice(3).map(Number);
  if (!amount || !idxs.length) {
    console.log("usage: node topup.cjs <amountSol> <fleetIndex...>");
    process.exit(1);
  }
  const builder = builderKeypair().publicKey;
  const lamports = Math.floor(amount * 1e9);
  for (const i of idxs) {
    const kp = fleetKeypair(i);
    const bal = await balances(kp.publicKey);
    if (bal.sol < amount + 0.006) {
      console.log(`fleet#${i} skip: SOL ${bal.sol.toFixed(4)} too low to send ${amount} and keep a fee floor`);
      continue;
    }
    const tx = new Transaction().add(
      SystemProgram.transfer({ fromPubkey: kp.publicKey, toPubkey: builder, lamports }),
    );
    const sig = await connection.sendTransaction(tx, [kp]);
    // poll-confirm
    for (let n = 0; n < 30; n++) {
      const st = await connection.getSignatureStatuses([sig], { searchTransactionHistory: true });
      const v = st.value[0];
      if (v && (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized")) break;
      await new Promise((r) => setTimeout(r, 2000));
    }
    console.log(`fleet#${i} -> builder ${amount} SOL sig ${sig}`);
  }
  const b = await balances(builder);
  console.log(`builder now: SOL ${b.sol.toFixed(4)} mUSDC ${b.musdc}`);
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
