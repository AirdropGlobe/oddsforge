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
Live on Solana devnet since 3 Dec 2026: 8 markets created and seeded with
760 mUSDC (4 binary markets + a 4-leg multi-outcome group, "Which finalist
wins the Solana Perps & PM hackathon?"), 13 wallets funded and active
(1 builder/creator + 12 early-user wallets, 1,000 mUSDC each from the pm-AMM
devnet faucet), 6 additional LP deposits (110 mUSDC), 25 swaps landed with
175 mUSDC of USDC-leg input volume (≈3.5 mUSDC in protocol/creator fees at
the program's 2%), and 52 successful on-chain transactions across the market
accounts. The coherence keeper is proven live: after trading pushed the
group's leg prices to Σ = 114.9%, the keeper's two rebalance trades brought
the sum back to 98.3% (drift −1.7%, inside its 3% band). All activity is our
own wallets on devnet — no mainnet, no real funds — and every figure is
reproducible from the on-chain market accounts and the run logs in the repo.

**Links**
- GitHub: [repo URL — pending: repo is committed locally; push to
  github.com/AirdropGlobe requires `gh auth login` or a browser push]
- Live demo: https://muse.ai/files/1462197323632110/1160879976812575/ssr8q18zbaznx8mkmzbtdq1s/index.html
  (temporary file-host link, expires 2026-12-04 22:42 UTC — replace with the
  GitHub Pages URL once the repo is pushed; the app is a single-file build,
  app/dist/index.html, deployable to any static host)
- Demo video: https://muse.ai/files/1462197323632110/1700746825086436/9g9ufz8leqtcf0mp3z306f6a/oddsforge-demo-walkthrough.mp4
  (temporary file-host link, expires 2026-12-04 22:51 UTC — re-upload or move
  to the repo/YouTube before submitting; file also in the workspace evidence)

**Track/bounty:** Main track + PREDICT Spark (best use of the pm-AMM).
