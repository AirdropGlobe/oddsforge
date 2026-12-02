import { PublicKey } from "@solana/web3.js";

export const RPC_URL = "https://api.devnet.solana.com";
export const PROGRAM_ID = new PublicKey("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y");
export const MUSDC_MINT = new PublicKey("3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ");
/** OddsForge builder wallet (devnet only) — markets it creates are badged in the UI. */
export const BUILDER_PUBKEY = "6QApnrMhBHosyoJrcRCv9qjjJkPj99bVUg3V3ww5VyRd";
export const STORAGE_KEY = "oddsforge-burner";
export const txUrl = (sig: string) => `https://solscan.io/tx/${sig}?cluster=devnet`;
export const acctUrl = (addr: string) => `https://solscan.io/account/${addr}?cluster=devnet`;
