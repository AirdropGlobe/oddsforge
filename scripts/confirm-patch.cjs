/**
 * The sandbox egress proxy breaks WebSocket connections to the devnet RPC
 * ("ws error: write EPROTO ... wrong version number"), and web3.js confirms
 * transactions over a WS signature subscription — so every sendAndConfirm
 * reports a timeout even when the transaction lands.
 *
 * This patch replaces Connection.confirmTransaction with HTTP polling of
 * getSignatureStatuses. Require it BEFORE creating any client in Node scripts.
 * (Browsers are unaffected and don't need it.)
 */
const { Connection } = require("@solana/web3.js");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

Connection.prototype.confirmTransaction = async function (strategy, commitment) {
  const sig = typeof strategy === "string" ? strategy : strategy.signature;
  const want = commitment || this.commitment || "confirmed";
  const rank = { processed: 0, confirmed: 1, finalized: 2 };
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    const res = await this.getSignatureStatuses([sig], { searchTransactionHistory: true });
    const v = res.value[0];
    if (v) {
      if (v.err) {
        const e = new Error("Transaction failed: " + JSON.stringify(v.err));
        e.signature = sig;
        throw e;
      }
      if (rank[v.confirmationStatus] >= rank[want]) {
        return { context: res.context, value: { err: null } };
      }
    }
    await sleep(2000);
  }
  const e = new Error("Transaction was not confirmed in 90s: " + sig);
  e.name = "TransactionExpiredTimeoutError";
  e.signature = sig;
  throw e;
};

module.exports = {};
