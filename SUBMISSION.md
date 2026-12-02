# Submission copy — Solana "Perps and Prediction Markets" hackathon

**Project name:** OddsForge

**One-liner:** A prediction-market studio + trading terminal on the Predict
pm-AMM — create markets, trade outcome tokens, provide liquidity and resolve,
with zero-setup burner wallets and a coherence keeper for multi-outcome
groups. Live on Solana devnet.

**What it does**
OddsForge is the product layer on top of the pm-AMM: a market board with live
on-chain prices, a trading terminal with exact (accrual-aware, fee-included)
quotes in all six swap directions, LP deposit/withdraw/residuals, a studio
that creates binary markets and multi-outcome groups, a portfolio with
claimable winnings, and burner wallets that let anyone — including judges —
trade within seconds, with no extension or devnet configuration.

**Why the pm-AMM (Spark bounty brief)**
Outcome tokens are most volatile near 50% and near expiry; constant-product
AMMs concentrate LP losses exactly there, LMSR requires a subsidised operator,
order books need professional makers before a market can open, and parimutuel
gives no live price or exit. The pm-AMM (Paradigm, 2024) has uniform
loss-versus-rebalancing at every price, decays liquidity as √(T−t) and
releases it to LPs continuously (LPs end with ~half their capital in
expectation, not ~zero), quotes any size instantly from t=0, and checks
solvency on-chain on every swap. OddsForge also fixes the protocol's known
multi-outcome drift with a keeper that trades group legs back toward
Σ = 100% between seeding and resolution.

**Built during the hackathon (1–8 Dec 2026)**
The entire app, studio, keeper and ops tooling in this repo. The pm-AMM
program, SDK, burner kit and quote helpers are the sponsor's open-source
work (MIT), credited in the README.

**Traction (devnet, on-chain)**
[UPDATE BEFORE SUBMITTING from scripts/stats.cjs output: seeded markets,
unique trading wallets, trade count, mUSDC volume, fees generated.]

**Links**
- GitHub: [repo URL]
- Live demo: [deployed app URL]
- Demo video: [video URL]

**Track/bounty:** Main track + PREDICT Spark (best use of the pm-AMM).
