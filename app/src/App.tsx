import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { PublicKey } from "@solana/web3.js";
import { BN } from "@anchor-lang/core";
import type { SwapDirection } from "@pm-amm/sdk";
import { useBurnerWallet } from "./lib/useBurnerWallet";
import { minOutput, quoteSwap, type SwapQuote } from "./lib/pm-amm-helpers";
import {
  fetchAllGroupViews,
  fetchAllMarketViews,
  fetchPositions,
  fmtTimeLeft,
  fmtUsd,
  type GroupView,
  type MarketView,
} from "./lib/data";
import { BUILDER_PUBKEY, STORAGE_KEY, acctUrl, txUrl } from "./lib/config";
import manifest from "./lib/manifest.json";
import "./styles.css";

const FEATURED: Set<string> = new Set([
  ...(manifest.markets as { pda: string }[]).map((m) => m.pda),
]);

type Tab = "markets" | "groups" | "create" | "portfolio" | "why";

function useMarketData() {
  const [markets, setMarkets] = useState<MarketView[]>([]);
  const [groups, setGroups] = useState<GroupView[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const history = useRef<Map<string, { t: number; p: number }[]>>(new Map());

  const load = useCallback(async () => {
    try {
      const views = await fetchAllMarketViews();
      const byPda = new Map(views.map((v) => [v.pda.toBase58(), v]));
      const gs = await fetchAllGroupViews(byPda);
      const now = Date.now();
      for (const v of views) {
        const key = v.pda.toBase58();
        const arr = history.current.get(key) ?? [];
        arr.push({ t: now, p: v.state.price });
        history.current.set(key, arr.slice(-120));
      }
      setMarkets(views);
      setGroups(gs);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const id = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 20_000);
    return () => clearInterval(id);
  }, [load]);

  return { markets, groups, loading, err, history: history.current, reload: load };
}

function Sparkline({ points }: { points: { t: number; p: number }[] }) {
  if (points.length < 2) return <span className="muted">collecting…</span>;
  const w = 220;
  const h = 48;
  const path = points
    .map((pt, i) => `${((i / (points.length - 1)) * w).toFixed(1)},${(h - pt.p * h).toFixed(1)}`)
    .join(" ");
  return (
    <svg width={w} height={h} className="spark">
      <polyline points={path} fill="none" stroke="#7ee2a8" strokeWidth="1.5" />
    </svg>
  );
}

function Price({ p }: { p: number }) {
  return <span className="price">{(p * 100).toFixed(1)}%</span>;
}

function App() {
  const wallet = useBurnerWallet({ storageKey: STORAGE_KEY });
  const data = useMarketData();
  const [tab, setTab] = useState<Tab>("markets");
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const live = useMemo(
    () => data.markets.filter((m) => !m.state.resolved && !m.state.expired),
    [data.markets],
  );
  const visible = useMemo(() => {
    const base = showAll ? live : live.filter((m) => FEATURED.size === 0 || FEATURED.has(m.pda.toBase58()) || m.authority === BUILDER_PUBKEY);
    return [...base].sort((a, b) => a.state.secondsLeft - b.state.secondsLeft);
  }, [live, showAll]);

  const selectedView = selected ? data.markets.find((m) => m.pda.toBase58() === selected) ?? null : null;

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 9000);
  };

  return (
    <div className="shell">
      <header>
        <div className="brand">
          <span className="logo">⚒️ OddsForge</span>
          <span className="tag">prediction markets on the pm-AMM · Solana devnet</span>
        </div>
        <div className="walletbox">
          {wallet.status === "ready" || wallet.status === "funding" ? (
            <>
              <span title={wallet.publicKey?.toBase58()}>
                👛 {wallet.publicKey?.toBase58().slice(0, 4)}…{wallet.publicKey?.toBase58().slice(-4)}
              </span>
              <span>{wallet.balances ? `${fmtUsd(wallet.balances.usdc)} mUSDC` : "…"}</span>
              <span className="muted">{wallet.balances ? `${wallet.balances.sol.toFixed(3)} SOL` : ""}</span>
              <button onClick={() => wallet.refresh()}>↻</button>
            </>
          ) : wallet.status === "error" ? (
            <span className="err">wallet: {wallet.error}</span>
          ) : (
            <span className="muted">setting up your wallet…</span>
          )}
        </div>
      </header>

      <nav>
        {(["markets", "groups", "create", "portfolio", "why"] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => { setTab(t); setSelected(null); }}>
            {t === "why" ? "Why pm-AMM?" : t[0].toUpperCase() + t.slice(1)}
          </button>
        ))}
        <span className="muted navstats">
          {data.loading ? "loading markets…" : `${live.length} live markets · ${data.groups.length} groups`}
          {data.err ? ` · RPC hiccup: ${data.err.slice(0, 60)}` : ""}
        </span>
      </nav>

      {notice && <div className="notice">{notice}</div>}

      {selectedView ? (
        <MarketDetail
          view={selectedView}
          history={data.history.get(selectedView.pda.toBase58()) ?? []}
          wallet={wallet}
          onBack={() => { setSelected(null); data.reload(); }}
          flash={flash}
        />
      ) : tab === "markets" ? (
        <section>
          <div className="row spread">
            <h2>{showAll ? "All live markets on the pm-AMM" : "OddsForge markets"}</h2>
            <label className="muted">
              <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} /> show every
              market on the protocol
            </label>
          </div>
          <div className="grid">
            {visible.map((m) => (
              <article key={m.pda.toBase58()} className="card" onClick={() => setSelected(m.pda.toBase58())}>
                <h3>{m.name}</h3>
                <div className="row spread">
                  <span>YES <Price p={m.state.price} /></span>
                  <span className="muted">{fmtTimeLeft(m.state.secondsLeft)}</span>
                </div>
                <Sparkline points={data.history.get(m.pda.toBase58()) ?? []} />
                <div className="row spread muted">
                  <span>pool ≈ {fmtUsd(m.poolValueUsdc)} mUSDC</span>
                  {m.authority === BUILDER_PUBKEY && <span className="badge">OddsForge</span>}
                  {m.group && <span className="badge alt">multi-outcome leg</span>}
                </div>
              </article>
            ))}
            {visible.length === 0 && !data.loading && <p className="muted">No live markets found yet.</p>}
          </div>
        </section>
      ) : tab === "groups" ? (
        <Groups groups={data.groups} onOpen={(pda) => setSelected(pda)} />
      ) : tab === "create" ? (
        <Create wallet={wallet} flash={flash} onDone={() => { data.reload(); setTab("markets"); }} />
      ) : tab === "portfolio" ? (
        <Portfolio wallet={wallet} markets={data.markets} flash={flash} onOpen={(pda) => setSelected(pda)} />
      ) : (
        <WhyPmAmm />
      )}

      <footer className="muted">
        Devnet play money only — mUSDC has no real value. Markets run on the Predict pm-AMM program{" "}
        <a href={acctUrl("GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y")} target="_blank" rel="noreferrer">
          GV1F…6y
        </a>{" "}
        · resolution is by each market's creator.
      </footer>
    </div>
  );
}

function Groups({ groups, onOpen }: { groups: GroupView[]; onOpen: (pda: string) => void }) {
  const ours = groups.filter((g) => g.legs.some((l) => l && l.authority === BUILDER_PUBKEY));
  const shown = ours.length ? ours : groups;
  return (
    <section>
      <h2>Multi-outcome markets</h2>
      <p className="muted">
        Each outcome is its own binary pm-AMM leg. Prices should sum to 100% — the OddsForge coherence keeper trades
        legs back toward parity when they drift (watch the drift column).
      </p>
      {shown.map((g) => (
        <article key={g.pda.toBase58()} className="card wide">
          <div className="row spread">
            <h3>{g.name}</h3>
            <span className={Math.abs(g.driftPct) < 2 ? "ok" : "warn"}>
              Σ {(g.sumPrices * 100).toFixed(1)}% · drift {g.driftPct >= 0 ? "+" : ""}
              {g.driftPct.toFixed(1)}%
            </span>
          </div>
          <div className="legs">
            {g.legs.map((leg, i) =>
              leg ? (
                <button key={i} className="leg" onClick={() => onOpen(leg.pda.toBase58())}>
                  <span>{leg.name}</span>
                  <Price p={leg.state.price} />
                </button>
              ) : (
                <span key={i} className="leg muted">leg {i} unavailable</span>
              ),
            )}
          </div>
        </article>
      ))}
      {shown.length === 0 && <p className="muted">No groups found.</p>}
    </section>
  );
}

const DIRECTIONS: { id: SwapDirection; label: string; inKind: string }[] = [
  { id: "usdcToYes", label: "Buy YES", inKind: "mUSDC" },
  { id: "usdcToNo", label: "Buy NO", inKind: "mUSDC" },
  { id: "yesToUsdc", label: "Sell YES", inKind: "YES tokens" },
  { id: "noToUsdc", label: "Sell NO", inKind: "NO tokens" },
  { id: "yesToNo", label: "YES → NO", inKind: "YES tokens" },
  { id: "noToYes", label: "NO → YES", inKind: "NO tokens" },
];

function MarketDetail({
  view,
  history,
  wallet,
  onBack,
  flash,
}: {
  view: MarketView;
  history: { t: number; p: number }[];
  wallet: ReturnType<typeof useBurnerWallet>;
  onBack: () => void;
  flash: (m: string) => void;
}) {
  const [dir, setDir] = useState<SwapDirection>("usdcToYes");
  const [amount, setAmount] = useState("10");
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState<{ yes: number; no: number }>({ yes: 0, no: 0 });
  const [lpAmt, setLpAmt] = useState("25");
  const [lpShares, setLpShares] = useState<string | null>(null);

  const loadPos = useCallback(async () => {
    if (!wallet.publicKey || !wallet.client) return;
    const map = await fetchPositions(wallet.connection, wallet.publicKey, [view]);
    setPos(map.get(view.pda.toBase58()) ?? { yes: 0, no: 0 });
    const lp = await wallet.client.fetchLpPosition(view.pda, wallet.publicKey).catch(() => null);
    setLpShares(lp ? lp.shares.toString() : null);
  }, [wallet.publicKey, wallet.client, wallet.connection, view]);

  useEffect(() => {
    loadPos();
  }, [loadPos]);

  const amtNum = parseFloat(amount) || 0;
  let quote: SwapQuote | null = null;
  let quoteErr: string | null = null;
  try {
    if (amtNum > 0 && !view.state.resolved && !view.state.expired)
      quote = quoteSwap(view.account, dir, Math.floor(amtNum * 1_000_000));
  } catch (e) {
    quoteErr = e instanceof Error ? e.message : String(e);
  }

  const act = async (fn: () => Promise<string>, label: string) => {
    setBusy(true);
    try {
      const sig = await fn();
      flash(`${label} confirmed: ${sig.slice(0, 12)}… — ${txUrl(sig)}`);
      await loadPos();
      wallet.refresh();
    } catch (e) {
      flash(`${label} failed: ${e instanceof Error ? e.message.slice(0, 180) : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const doSwap = () =>
    act(async () => {
      if (!wallet.client || !quote) throw new Error("no quote");
      return wallet.client.send.swap(view.pda, dir, Math.floor(amtNum * 1_000_000), minOutput(quote));
    }, DIRECTIONS.find((d) => d.id === dir)!.label);

  const winner = view.state.winner;
  const claimable = winner === "yes" ? pos.yes : winner === "no" ? pos.no : 0;

  return (
    <section>
      <button onClick={onBack}>← all markets</button>
      <h2>{view.name}</h2>
      <div className="row gap wrap">
        <span>YES <Price p={view.state.price} /></span>
        <span className="muted">pool ≈ {fmtUsd(view.poolValueUsdc)} mUSDC</span>
        <span className="muted">{fmtTimeLeft(view.state.secondsLeft)}</span>
        {view.state.resolved ? (
          <span className="badge">resolved: {winner?.toUpperCase()}</span>
        ) : view.state.expired ? (
          <span className="badge alt">ended — awaiting resolution</span>
        ) : (
          <span className="badge">live</span>
        )}
        <a href={acctUrl(view.pda.toBase58())} target="_blank" rel="noreferrer">on Solscan ↗</a>
      </div>
      <Sparkline points={history} />

      <div className="cols">
        <div className="card">
          <h3>Trade</h3>
          <div className="row wrap gap">
            {DIRECTIONS.map((d) => (
              <button key={d.id} className={dir === d.id ? "active" : ""} onClick={() => setDir(d.id)}>
                {d.label}
              </button>
            ))}
          </div>
          <label>
            Amount ({DIRECTIONS.find((d) => d.id === dir)!.inKind})
            <input type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} />
          </label>
          {quote ? (
            <p className="muted">
              You receive ≈ <b>{fmtUsd(quote.out / 1_000_000)}</b> {dir.includes("ToUsdc") ? "mUSDC" : dir.endsWith("Yes") ? "YES" : "NO"}
              {" "}· fee {fmtUsd(quote.fee / 1_000_000)} mUSDC (2%, half to the market creator)
            </p>
          ) : (
            <p className="muted">{quoteErr ?? "Enter an amount to see a live quote (exact pm-AMM math, fee included)."}</p>
          )}
          <button disabled={busy || !quote || wallet.status !== "ready"} onClick={doSwap}>
            {busy ? "sending…" : DIRECTIONS.find((d) => d.id === dir)!.label}
          </button>
          <p className="muted">
            Your position: {fmtUsd(pos.yes)} YES · {fmtUsd(pos.no)} NO
            {pos.yes > 0 && pos.no > 0 && (
              <>
                {" "}·{" "}
                <button
                  disabled={busy}
                  onClick={() =>
                    act(
                      () => wallet.client!.send.redeemPair(view.pda, Math.floor(Math.min(pos.yes, pos.no) * 1_000_000)),
                      "Redeem pair",
                    )
                  }
                >
                  redeem {fmtUsd(Math.min(pos.yes, pos.no))} YES+NO pairs for mUSDC
                </button>
              </>
            )}
          </p>
          {claimable > 0 && (
            <button disabled={busy} onClick={() => act(() => wallet.client!.send.claimWinnings(view.pda), "Claim winnings")}>
              Claim {fmtUsd(claimable)} mUSDC winnings
            </button>
          )}
        </div>

        <div className="card">
          <h3>Provide liquidity</h3>
          <p className="muted">
            pm-AMM LPs earn continuously as liquidity decays toward expiry — the pool pays out as it winds down
            instead of bleeding to arbitrageurs at the end.
          </p>
          <label>
            Deposit (mUSDC)
            <input type="number" min="0" step="any" value={lpAmt} onChange={(e) => setLpAmt(e.target.value)} />
          </label>
          <button
            disabled={busy || wallet.status !== "ready"}
            onClick={() => act(() => wallet.client!.send.depositLiquidity(view.pda, parseFloat(lpAmt) || 0), "LP deposit")}
          >
            {busy ? "sending…" : "Deposit liquidity"}
          </button>
          {lpShares !== null && lpShares !== "0" ? (
            <p className="muted">
              Your LP shares: {lpShares}{" "}
              <button
                disabled={busy}
                onClick={() =>
                  act(() => wallet.client!.send.withdrawLiquidity(view.pda, new BN(lpShares)), "LP withdraw")
                }
              >
                withdraw all
              </button>{" "}
              <button disabled={busy} onClick={() => act(() => wallet.client!.send.claimLpResiduals(view.pda), "Claim LP residuals")}>
                claim residuals
              </button>
            </p>
          ) : (
            <p className="muted">No LP position yet on this market.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Create({
  wallet,
  flash,
  onDone,
}: {
  wallet: ReturnType<typeof useBurnerWallet>;
  flash: (m: string) => void;
  onDone: () => void;
}) {
  const [name, setName] = useState("Will SOL close above $250 on Dec 31?");
  const [hours, setHours] = useState("72");
  const [seed, setSeed] = useState("50");
  const [liq, setLiq] = useState("100");
  const [busy, setBusy] = useState(false);
  const [gName, setGName] = useState("Who wins the Dec 20 exhibition match?");
  const [legs, setLegs] = useState("Team Alpha, Team Beta, Draw");
  const [gBudget, setGBudget] = useState("50");

  const sol = wallet.balances?.sol ?? 0;

  const createBinary = async () => {
    if (!wallet.client) return;
    setBusy(true);
    try {
      const r = await wallet.client.send.createMarket({
        name: name.slice(0, 64),
        durationSecs: Math.max(300, Math.floor(parseFloat(hours) * 3600)),
        initialPriceBps: Math.round(parseFloat(seed) * 100),
        depositUsdc: parseFloat(liq) || 0,
      });
      flash(`Market created: ${r.marketPda} (tx ${r.signature.slice(0, 12)}…)`);
      onDone();
    } catch (e) {
      flash(`Create failed: ${e instanceof Error ? e.message.slice(0, 200) : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const createGroup = async () => {
    if (!wallet.client) return;
    setBusy(true);
    try {
      const legNames = legs.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 32);
      const r = await wallet.client.flows.createGroup({
        name: gName.slice(0, 64),
        legNames,
        durationSecs: Math.max(300, Math.floor(parseFloat(hours) * 3600)),
        budgetPerLegUsdc: parseFloat(gBudget) || 0,
      });
      flash(`Group created: ${r.groupPda} with ${r.legMarketIds.length} legs`);
      onDone();
    } catch (e) {
      flash(`Group create failed: ${e instanceof Error ? e.message.slice(0, 200) : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h2>Market studio</h2>
      <p className="muted">
        Creating a market costs ≈0.04 SOL in account rent. Your in-app wallet holds {sol.toFixed(3)} SOL
        {sol < 0.04 ? " — not enough yet. Import a funded devnet wallet in Portfolio, or trade on the markets OddsForge has already seeded." : "."}
      </p>
      <div className="cols">
        <div className="card">
          <h3>New binary market</h3>
          <label>Question<input value={name} onChange={(e) => setName(e.target.value)} maxLength={64} /></label>
          <label>Duration (hours)<input type="number" value={hours} onChange={(e) => setHours(e.target.value)} /></label>
          <label>Seed YES price (%)<input type="number" min="1" max="99" value={seed} onChange={(e) => setSeed(e.target.value)} /></label>
          <label>Starting liquidity (mUSDC)<input type="number" value={liq} onChange={(e) => setLiq(e.target.value)} /></label>
          <button disabled={busy || wallet.status !== "ready"} onClick={createBinary}>{busy ? "creating…" : "Create market"}</button>
        </div>
        <div className="card">
          <h3>New multi-outcome group</h3>
          <label>Question<input value={gName} onChange={(e) => setGName(e.target.value)} maxLength={64} /></label>
          <label>Outcomes (comma-separated, 2–32)<input value={legs} onChange={(e) => setLegs(e.target.value)} /></label>
          <label>Liquidity per outcome (mUSDC)<input type="number" value={gBudget} onChange={(e) => setGBudget(e.target.value)} /></label>
          <button disabled={busy || wallet.status !== "ready"} onClick={createGroup}>{busy ? "creating…" : "Create group"}</button>
        </div>
      </div>
    </section>
  );
}

function Portfolio({
  wallet,
  markets,
  flash,
  onOpen,
}: {
  wallet: ReturnType<typeof useBurnerWallet>;
  markets: MarketView[];
  flash: (m: string) => void;
  onOpen: (pda: string) => void;
}) {
  const [positions, setPositions] = useState<Map<string, { yes: number; no: number }>>(new Map());
  const [importText, setImportText] = useState("");

  const load = useCallback(async () => {
    if (!wallet.publicKey) return;
    setPositions(await fetchPositions(wallet.connection, wallet.publicKey, markets));
  }, [wallet.publicKey, wallet.connection, markets]);

  useEffect(() => {
    load();
  }, [load]);

  const held = markets.filter((m) => {
    const p = positions.get(m.pda.toBase58());
    return p && (p.yes > 0 || p.no > 0);
  });

  return (
    <section>
      <h2>Portfolio</h2>
      <p className="muted">
        Wallet {wallet.publicKey?.toBase58()} · {wallet.balances ? `${fmtUsd(wallet.balances.usdc)} mUSDC · ${wallet.balances.sol.toFixed(3)} SOL` : "…"}
      </p>
      {held.length === 0 && <p className="muted">No outcome tokens yet — open a market and make your first trade.</p>}
      {held.map((m) => {
        const p = positions.get(m.pda.toBase58())!;
        const winner = m.state.winner;
        const claim = winner === "yes" ? p.yes : winner === "no" ? p.no : 0;
        return (
          <article key={m.pda.toBase58()} className="card wide row spread">
            <button className="leg" onClick={() => onOpen(m.pda.toBase58())}>{m.name}</button>
            <span>{fmtUsd(p.yes)} YES · {fmtUsd(p.no)} NO</span>
            {claim > 0 ? (
              <button onClick={async () => { try { const sig = await wallet.client!.send.claimWinnings(m.pda); flash(`Claimed ${fmtUsd(claim)} mUSDC: ${sig.slice(0, 12)}…`); load(); wallet.refresh(); } catch (e) { flash(`Claim failed: ${e instanceof Error ? e.message.slice(0, 160) : String(e)}`); } }}>
                Claim {fmtUsd(claim)} mUSDC
              </button>
            ) : (
              <span className="muted">{m.state.resolved ? "resolved" : fmtTimeLeft(m.state.secondsLeft)}</span>
            )}
          </article>
        );
      })}
      <div className="card wide">
        <h3>Wallet tools (devnet only)</h3>
        <div className="row gap wrap">
          <button onClick={() => { const k = wallet.exportKey(); if (k) { navigator.clipboard?.writeText(k); flash("Burner secret copied — import it in Phantom (devnet) or on another device."); } }}>
            Copy my wallet secret
          </button>
          <button onClick={() => wallet.reset()}>Start fresh with a new wallet</button>
        </div>
        <label>
          Import a wallet secret (base58)
          <input value={importText} onChange={(e) => setImportText(e.target.value)} placeholder="base58 secret key" />
        </label>
        <button
          onClick={() => {
            try {
              wallet.importKey(importText);
              flash("Wallet imported.");
            } catch {
              flash("That secret doesn't parse — check and retry.");
            }
          }}
        >
          Import
        </button>
      </div>
    </section>
  );
}

function WhyPmAmm() {
  return (
    <section className="prose">
      <h2>Why the pm-AMM?</h2>
      <p>
        Outcome tokens are not ordinary assets: a YES token pays 1 if the event happens and 0 if it doesn't, so its
        volatility explodes near 50% and near expiry. OddsForge is built on the <b>pm-AMM</b> (Moallemi &amp; Robinson,
        Paradigm 2024) because it is the only AMM designed for exactly that asset:
      </p>
      <ul>
        <li>
          <b>Uniform LVR.</b> The pm-AMM's expected loss to arbitrageurs is a constant fraction of pool value at every
          price. A constant-product pool (Uniswap-style) concentrates LP losses exactly where outcome tokens are most
          dangerous; LMSR needs a subsidised market maker who is guaranteed to lose money.
        </li>
        <li>
          <b>Liquidity that winds down, not out.</b> The dynamic pm-AMM scales liquidity by √(T−t) and releases it to
          LPs continuously, so LPs end with about half their capital in expectation instead of ~zero at expiry — the
          fate of LPs in a naive pool on a resolved market.
        </li>
        <li>
          <b>Always-on, no order book to babysit.</b> An order book needs professional market makers quoting both
          sides of every market from day one; a parimutuel pool can't trade after you enter and gives no live price.
          The pm-AMM quotes instantly at any size, from the first second, with the price as a real probability.
        </li>
        <li>
          <b>Solvent by construction.</b> Every swap is checked on-chain: the vault must always cover every
          outstanding winning token. YES+NO pairs redeem 1:1 for collateral at any time.
        </li>
        <li>
          <b>Composable.</b> Binary legs compose into multi-outcome groups, commitment vaults let a crowd bootstrap
          liquidity, and bet vaults turn a pot between friends into a tradeable market — all in one program.
        </li>
      </ul>
      <p className="muted">
        Known limits, honestly: resolution is by the market creator (no oracle yet), and multi-outcome legs only sum
        to 100% at seeding and resolution — which is why OddsForge ships a coherence keeper that trades drift back
        toward parity.
      </p>
    </section>
  );
}

export function mount() {
  createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
