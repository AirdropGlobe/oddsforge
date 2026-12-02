/**
 * Fund wallets from the pm-AMM devnet faucet (play money only).
 * Usage:
 *   node fund.cjs builder 0 1 2 3 ...   (fleet indices after "builder" optional)
 * Prints balances before/after. Faucet limit: 1 claim per wallet per hour.
 */
const { builderKeypair, fleetKeypair, balances, claimFaucet, sleep } = require("./lib.cjs");

(async () => {
  const targets = [];
  const args = process.argv.slice(2);
  if (args.includes("builder")) targets.push({ label: "builder", kp: builderKeypair() });
  for (const a of args) {
    if (/^\d+$/.test(a)) targets.push({ label: "fleet#" + a, kp: fleetKeypair(Number(a)) });
  }
  if (!targets.length) {
    console.log("usage: node fund.cjs builder [fleetIndex ...]");
    process.exit(1);
  }
  for (const t of targets) {
    const pk = t.kp.publicKey;
    const before = await balances(pk);
    const claim = await claimFaucet(pk);
    const after = await balances(pk);
    console.log(
      `${t.label} ${pk.toBase58()} before SOL ${before.sol.toFixed(4)} / mUSDC ${before.musdc}` +
        ` | claim ${claim.ok ? "OK (+" + claim.amount + " mUSDC, +" + claim.sol + " SOL) sig " + claim.signature : "FAIL " + (claim.error || claim.status)}` +
        ` | after SOL ${after.sol.toFixed(4)} / mUSDC ${after.musdc}`,
    );
    await sleep(1500);
  }
})().catch((e) => { console.error("ERR", e.message); process.exit(1); });
