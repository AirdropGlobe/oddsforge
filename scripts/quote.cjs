/**
 * CJS market-state + spot quote for scripts. Mirrors the rescaling in the
 * official pm-amm-helpers.ts (reserves are stored as of lastAccrualTs).
 * Spot approximation: fine for the small devnet trades the scripts place;
 * the web app uses the exact curve solver for user quotes.
 */
const { i80f48ToNumber, capitalPhi } = require("@pm-amm/sdk/math");

function marketState(m, now = Math.floor(Date.now() / 1000)) {
  const endTs = m.endTs.toNumber();
  const lZero = i80f48ToNumber(m.lZero);
  const secondsLeft = Math.max(endTs - now, 0);
  const lEff = lZero * Math.sqrt(Math.max(endTs - now, 1));
  const lLast = lZero * Math.sqrt(Math.max(endTs - m.lastAccrualTs.toNumber(), 1));
  const scale = lLast > 0 ? lEff / lLast : 0;
  const x = i80f48ToNumber(m.reserveYes) * scale;
  const y = i80f48ToNumber(m.reserveNo) * scale;
  const winner = m.winningSide === 1 ? "yes" : m.winningSide === 2 ? "no" : null;
  const price = winner ? (winner === "yes" ? 1 : 0) : lEff > 0 ? capitalPhi((y - x) / lEff) : 0.5;
  return { x, y, lEff, price, secondsLeft, expired: secondsLeft === 0, resolved: m.resolved, winner };
}

/** Rough expected output (raw units) at spot, fee-aware on USDC legs. */
function spotOut(state, direction, amountInRaw) {
  const p = state.price;
  switch (direction) {
    case "usdcToYes": return (amountInRaw * 0.98) / Math.max(p, 0.01);
    case "usdcToNo": return (amountInRaw * 0.98) / Math.max(1 - p, 0.01);
    case "yesToUsdc": return amountInRaw * p * 0.98;
    case "noToUsdc": return amountInRaw * (1 - p) * 0.98;
    case "yesToNo": return amountInRaw * (p / Math.max(1 - p, 0.01));
    case "noToYes": return amountInRaw * ((1 - p) / Math.max(p, 0.01));
    default: throw new Error("bad direction " + direction);
  }
}

/** minOutput with a tolerance band under the spot estimate (default 12%). */
function spotMinOut(state, direction, amountInRaw, tol = 0.12) {
  return Math.floor(spotOut(state, direction, amountInRaw) * (1 - tol));
}

module.exports = { marketState, spotOut, spotMinOut };
