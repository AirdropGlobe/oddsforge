/**
 * Shared helpers for OddsForge ops scripts (Node, CommonJS on purpose:
 * @anchor-lang/core is CJS and the SDK's ESM build fails under raw Node).
 *
 * Wallet sources (paths via env, secrets NEVER printed or copied):
 * - BUILDER_WALLET: JSON array keypair file (the quickstart devnet wallet).
 * - FLEET_WALLETS: the user's Solana fleet JSON (array of
 *   { no, address, secret_key_array, ... }); only indices passed by the
 *   caller are loaded, and only ever used on DEVNET.
 */
require("./confirm-patch.cjs");
const fs = require("fs");
const path = require("path");
const { Connection, Keypair, PublicKey, LAMPORTS_PER_SOL } = require("@solana/web3.js");
const { AnchorProvider, Wallet } = require("@anchor-lang/core");
const { getAssociatedTokenAddressSync } = require("@solana/spl-token");
const { PmAmmClient } = require("@pm-amm/sdk");

const RPC = process.env.RPC_URL || "https://api.devnet.solana.com";
const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
const MUSDC = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
const FAUCET = "https://pm-amm-devnet.vercel.app/api/faucet";
const MANIFEST = path.join(__dirname, "markets.json");
const APP_MANIFEST = path.join(__dirname, "..", "app", "src", "lib", "manifest.json");

const connection = new Connection(RPC, "confirmed");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function builderKeypair() {
  const file = process.env.BUILDER_WALLET;
  if (!file) throw new Error("BUILDER_WALLET env not set");
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(file, "utf8"))));
}

function fleetKeypair(index) {
  const file = process.env.FLEET_WALLETS;
  if (!file) throw new Error("FLEET_WALLETS env not set");
  const all = JSON.parse(fs.readFileSync(file, "utf8"));
  const entry = all[index];
  if (!entry) throw new Error("fleet index out of range: " + index);
  return Keypair.fromSecretKey(Uint8Array.from(entry.secret_key_array));
}

function clientFor(keypair) {
  const provider = new AnchorProvider(connection, new Wallet(keypair), { commitment: "confirmed" });
  return PmAmmClient.fromProvider(provider, PROGRAM_ID, MUSDC);
}

const readClient = PmAmmClient.readOnly(connection, PROGRAM_ID, MUSDC);

async function balances(pubkey) {
  const ata = getAssociatedTokenAddressSync(MUSDC, pubkey);
  const [lamports, tok] = await Promise.all([
    connection.getBalance(pubkey),
    connection.getTokenAccountBalance(ata).then((b) => Number(b.value.uiAmount ?? 0)).catch(() => 0),
  ]);
  return { sol: lamports / LAMPORTS_PER_SOL, musdc: tok };
}

/** Claim the pm-AMM faucet (1,000 mUSDC + 0.02 SOL as role "player"). Never throws. */
async function claimFaucet(pubkey) {
  try {
    const res = await fetch(FAUCET, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ wallet: pubkey.toBase58(), role: "player" }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, status: res.status, error: body.error || res.statusText };
    // poll the faucet signature over HTTP
    for (let i = 0; i < 20; i++) {
      const st = await connection.getSignatureStatuses([body.signature], { searchTransactionHistory: true });
      const v = st.value[0];
      if (v && (v.confirmationStatus === "confirmed" || v.confirmationStatus === "finalized")) break;
      await sleep(2000);
    }
    return { ok: true, signature: body.signature, amount: body.amount, sol: body.sol ?? 0 };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

function loadManifest() {
  if (fs.existsSync(MANIFEST)) return JSON.parse(fs.readFileSync(MANIFEST, "utf8"));
  return { builder: builderKeypair().publicKey.toBase58(), markets: [], groups: [] };
}

function saveManifest(m) {
  fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2));
  fs.writeFileSync(APP_MANIFEST, JSON.stringify(m, null, 2));
}

module.exports = {
  RPC, PROGRAM_ID, MUSDC, connection, readClient, sleep,
  builderKeypair, fleetKeypair, clientFor, balances, claimFaucet,
  loadManifest, saveManifest,
};
