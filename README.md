# OddsForge — prediction markets on the pm-AMM

**A prediction-market studio + trading terminal built on the Predict pm-AMM
(Solana devnet), for the Solana "Perps and Prediction Markets" hackathon
(1–8 Dec 2026), targeting the main track and the PREDICT Spark bounty.**

OddsForge takes the pm-AMM — Paradigm's uniform-LVR AMM for outcome tokens,
implemented on Solana by Predict — and wraps it in the product layer it
doesn't ship with: a market board, a trading terminal with exact quotes, LP
 tooling, a market-creation studio, multi-outcome groups with a **coherence
keeper**, and zero-setup **burner wallets** so anyone can trade in one tap.

Everything runs on **devnet** with mock USDC (mUSDC). No real money anywhere.

## What was built during the hackathon

- **`app/`** — Vite + React + TypeScript front end:
  - **Market board**: every live pm-AMM market with real on-chain YES prices,
    pool values, time left, and price-history sparklines (batched reads,
    20 s polling that pauses when the tab is hidden).
  - **Trading terminal**: all six swap directions (buy/sell YES/NO,
    YES↔NO) with *exact* quotes from the official pm-AMM helper math
    (accrual-aware, 2% fee included, 1% slippage bound), positions,
    YES+NO pair redemption, and winnings claims.
  - **LP panel**: deposit/withdraw liquidity and claim residuals, with the
    position's shares read from chain.
  - **Multi-outcome groups**: every leg's price, the Σ of probabilities and
    a live drift indicator.
  - **Market studio**: create binary markets (custom seed price) and
    multi-outcome groups from the UI.
  - **Portfolio**: balances, positions across all markets, claimable
    winnings, burner-wallet export/import/reset.
  - **Burner wallets**: a visitor's browser creates a wallet and the pm-AMM
    faucet funds it (1,000 mUSDC + devnet SOL) — no extension, no devnet
    setup, no popups. Judges can trade within seconds of opening the page.
- **`scripts/`** — Node (CJS) ops tooling:
  - `seed.cjs` — creates the launch market set from the builder wallet.
  - `keeper.cjs` — **coherence keeper**: watches multi-outcome groups and
    trades legs back toward Σ = 100% when they drift (the pm-AMM only forces
    coherence at seeding and resolution — see §7 of the protocol docs), and
    accrues live markets so quotes stay fresh.
  - `traction.cjs` — trading sessions from distinct wallets to bootstrap
    liquidity and price discovery.
  - `trade.cjs` / `resolve.cjs` / `stats.cjs` / `fund.cjs` — one-off trades,
    the resolution desk (creator resolves → winners claim), and traction
    reporting (tx counts, unique signers per market).
  - `confirm-patch.cjs` — HTTP-polling transaction confirmation for
    environments where WebSocket subscriptions are unavailable.

## Why the pm-AMM (and not an order book / LMSR / CPAMM / parimutuel)

Outcome tokens break ordinary AMMs: volatility explodes near 50% and near
expiry, so LPs in a constant-product pool are systematically drained at
resolution, and LMSR needs a subsidised operator who loses by design. The
pm-AMM is derived (Moallemi & Robinson, Paradigm 2024) so that expected
arbitrage loss is a *constant fraction of pool value at every price*
(uniform LVR), and its dynamic form decays liquidity as √(T−t), releasing it
to LPs continuously — LPs finish with ~half their capital in expectation
instead of ~zero. An order book can't quote a brand-new market at 3 a.m.
with no market makers; a parimutuel pool gives no live price and no exit.
The pm-AMM quotes any size instantly from t=0, is solvent by construction
(every swap is checked on-chain against outstanding winning tokens), and its
binary legs compose into multi-outcome groups, commitment vaults and bet
vaults in a single program. Full argument in the app's "Why pm-AMM?" tab.

## Run it

```bash
# front end
cd app && npm install && npm run dev      # http://localhost:5173
# production build
cd app && npm run build

# ops scripts (need a funded devnet builder wallet)
cd scripts && npm install
BUILDER_WALLET=/path/to/devnet-wallet.json \
FLEET_WALLETS=/path/to/solana_wallets.json \
  node seed.cjs          # create the launch markets
node keeper.cjs --once   # one coherence pass (drop --once to loop)
node stats.cjs           # traction report
```

Wallets are funded by the pm-AMM devnet faucet
(`POST https://pm-amm-devnet.vercel.app/api/faucet`, 1,000 mUSDC + a devnet
SOL drip per wallet per hour).

## On-chain coordinates (devnet)

- pm-AMM program: `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`
- Collateral (mock USDC): `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ`
- Seeded OddsForge markets: see `scripts/markets.json` (mirrored into the
  app at `app/src/lib/manifest.json`).

## Honest limitations

- Resolution is by each market's creator (the pm-AMM has no oracle yet);
  OddsForge's resolution desk is the creator-side flow, nothing more.
- Devnet only; the burner-wallet pattern (secret in localStorage) is for
  play money and must never be used with real funds.
- The public devnet RPC rate-limits; the app batches reads and polls
  politely (≥15 s, paused when hidden).

## Credits

Built on the open-source [pm-AMM](https://github.com/sparkfun-labs/pm-amm)
by Predict / Sparkfun Labs (MIT) — SDK, burner-wallet kit and quote helpers
are theirs; the product, keeper, studio and ops tooling are OddsForge's.
