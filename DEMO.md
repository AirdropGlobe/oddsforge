# Demo video script — OddsForge (< 3 minutes)

Shot list + narration. Record at 1080p, browser zoom ~110%, devnet app open
at the local/dev URL. Keep each shot moving; total ≈ 2:40.

**0:00–0:15 — Hook (market board)**
> "Prediction markets run on order books that need professional market
> makers from day one. OddsForge is a full prediction-market product built
> on the pm-AMM — the AMM actually designed for outcome tokens — live on
> Solana devnet. Every price you see is on-chain, right now."

**0:15–0:40 — Zero-setup wallet (reload page, wallet auto-funds)**
> "No wallet extension, no devnet setup. The app creates a burner wallet in
> your browser and the pm-AMM faucet funds it — a thousand mock USDC and
> devnet SOL. Judges can trade in one tap."

**0:40–1:15 — Trade (open a market, buy YES, show quote + Solscan link)**
> "Open a market. The quote is exact pm-AMM math — accrual-aware, fee
> included — not a guess. Buy YES… confirmed on-chain [click Solscan link].
> I can sell, flip YES to NO fee-free, or redeem a YES+NO pair for a dollar
> at any time."

**1:15–1:40 — Liquidity (LP panel, deposit)**
> "Providing liquidity is where the pm-AMM is different: its liquidity
> decays toward expiry and pays out to LPs continuously, so LPs aren't
> wiped out at resolution like in a constant-product pool. Deposit… done."

**1:40–2:05 — Multi-outcome + the keeper (Groups tab, drift column)**
> "Multi-outcome markets are groups of binary legs. The protocol only
> forces their prices to sum to one hundred percent at seeding and
> resolution — so OddsForge ships a coherence keeper [show terminal: keeper
> log] that watches the drift and trades legs back toward parity."

**2:05–2:25 — Studio + resolution (Create tab; then a resolved market claim)**
> "Anyone can launch a market or a whole multi-outcome group from the
> studio. When a market ends, its creator resolves it and winners claim —
> [click Claim] — one token, one dollar."

**2:25–2:40 — Close (Why pm-AMM tab)**
> "Order books need makers, LMSR needs a subsidy, constant-product pools
> bleed at expiry. The pm-AMM quotes instantly, stays solvent by
> construction, and treats LPs fairly. OddsForge is the product layer that
> makes it usable. Built this week, on devnet, open source."
