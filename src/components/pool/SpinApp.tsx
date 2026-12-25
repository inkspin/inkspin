"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LINEUP } from "@/lib/pool/lineup";
import type { PrizeView, SpinView } from "@/lib/pool/read";
import { poolStore, usePool } from "@/lib/pool/store";
import { TokenIcon } from "../TokenIcon";
import { useSound } from "@/lib/hooks";
import { Activity } from "./Activity";
import { Machine } from "./Machine";
import { SkeletonRows } from "./motion";
import { fmtEth, fmtToken, pct, RarityBadge, RARITY_STYLE, short, TierBar, usd, useEthUsd } from "./ui";
import { WalletButton } from "./WalletButton";

const ACK_KEY = "inkspin:ack:v1";

export function SpinApp() {
  const s = usePool();
  const pool = s.pool;
  const live = s.status === "ready" && pool && pool.version > 0;
  const [selected, setSelected] = useState(0);
  const ctl = useSpinControl();

  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Spin the machine</p>
          <h1 className="mt-1 font-display text-4xl font-extrabold tracking-tight">Ink Prize Pool</h1>
          <p className="mt-1 text-ink-soft">Pull a random Ink token from a transparent pool. Odds are fixed and published on the contract.</p>
        </div>
        {live && <TierBar prizes={pool.prizes} className="w-full max-w-sm" />}
      </div>

      {s.status === "error" && <p className="mt-6 rounded-2xl border border-persimmon/50 bg-[#ffe3da] p-4 text-sm text-[#7a2a14]">{s.error}</p>}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <div className="min-w-0 space-y-6">
          {live ? (
            <>
              <Machine count={ctl.count} onPull={ctl.go} canPull={!ctl.reason && s.stage === "idle" && !s.busy} hint={ctl.reason} />
              <Carousel prizes={pool.prizes} selected={selected} onSelect={setSelected} />
              <PrizeDetail p={pool.prizes[selected] ?? pool.prizes[0]} explorer={s.explorer} />
            </>
          ) : (
            <NotOpen loading={s.status === "loading"} />
          )}
          {s.wallet.connected && live && <YourSpins />}
        </div>
        <div className="space-y-6">
          <SpinPanel ctl={ctl} />
          <Fairness />
        </div>
      </div>

      {live && (
        <section className="mt-10" aria-labelledby="live">
          <h2 id="live" className="font-display text-2xl font-extrabold">
            Live activity
          </h2>
          <Activity className="mt-4" />
        </section>
      )}
      <Faq />
      {ctl.asking && <Ack onDone={ctl.answer} />}
    </div>
  );
}

/** Spin count, the first-spin check and the spin action, shared by the lever and the Spin button. */
function useSpinControl() {
  const s = usePool();
  const store = poolStore();
  const [count, setCount] = useState<1 | 3 | 5>(1);
  const [ack, setAck] = useState(false);
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    try {
      setAck(localStorage.getItem(ACK_KEY) === "1");
    } catch {}
  }, []);
  const pool = s.pool;
  const live = s.status === "ready" && pool && pool.version > 0;
  const reason = !live
    ? s.status === "not-launched"
      ? "Spins open when the pool is stocked."
      : "Reading the pool…"
    : pool.paused
      ? "Spins are paused right now."
      : pool.pullsAvailable < count
        ? pool.pullsAvailable === 0
          ? "The pool is restocking. Check back shortly."
          : `Only ${pool.pullsAvailable} pull${pool.pullsAvailable === 1 ? "" : "s"} stocked right now.`
        : !s.wallet.connected
          ? "Connect a wallet to spin."
          : s.wallet.wrongChain
            ? "Switch your wallet to Ink."
            : null;
  const go = () => {
    if (reason || s.busy || s.stage !== "idle") return;
    if (!ack) return setAsking(true);
    void store.spin(count);
  };
  const answer = (ok: boolean) => {
    setAsking(false);
    if (!ok) return;
    try {
      localStorage.setItem(ACK_KEY, "1");
    } catch {}
    setAck(true);
    void store.spin(count);
  };
  return { count, setCount, reason, go, asking, answer };
}
type SpinControl = ReturnType<typeof useSpinControl>;

function NotOpen({ loading }: { loading: boolean }) {
  return (
    <div className="rounded-3xl border border-line bg-card/80 p-6" data-testid="pool-not-open">
      <p className="eyebrow">{loading ? "Loading" : "Opening soon"}</p>
      <h2 className="mt-2 font-display text-2xl font-extrabold">{loading ? "Reading the pool on Ink…" : "The prize pool is being stocked."}</h2>
      {!loading && <p className="mt-2 text-ink-soft">Spins open as soon as the pool is funded on Ink. These tokens are lined up; amounts and odds will be read from the contract.</p>}
      {loading ? (
        <SkeletonRows rows={4} className="mt-5" />
      ) : (
      <ul className="mt-5 grid gap-2 sm:grid-cols-2">
        {LINEUP.map((t) => (
          <li key={t.slug} className="flex items-center gap-3 rounded-2xl border border-line px-3 py-2.5">
            <TokenIcon slug={t.slug} symbol={t.symbol} size={34} className="rounded-xl" />
            <span className="font-semibold">{t.name}</span>
            <span className="mono ml-auto text-xs text-ink-soft">${t.symbol}</span>
          </li>
        ))}
      </ul>
      )}
    </div>
  );
}

function Carousel({ prizes, selected, onSelect }: { prizes: PrizeView[]; selected: number; onSelect: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>(`[data-index="${selected}"]`)?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [selected]);
  return (
    <div
      className="rounded-3xl border border-line bg-card/60 p-3"
      role="listbox"
      aria-label="Prizes in the pool. Use the left and right arrow keys to browse."
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") onSelect(Math.min(prizes.length - 1, selected + 1));
        if (e.key === "ArrowLeft") onSelect(Math.max(0, selected - 1));
      }}
    >
      <div ref={ref} className="flex snap-x gap-3 overflow-x-auto pb-1 [scrollbar-width:thin]" data-testid="carousel">
        {prizes.map((p) => {
          const on = p.index === selected;
          return (
            <button
              key={p.index}
              type="button"
              role="option"
              aria-selected={on}
              data-index={p.index}
              onClick={() => onSelect(p.index)}
              className={`tilt w-40 shrink-0 snap-center rounded-2xl border p-3 text-left ${on ? "selected-ring border-transparent bg-card shadow-[0_8px_24px_rgba(96,56,235,0.18)]" : "border-line bg-card/70 hover:border-ink-soft"}`}
            >
              <div className="flex items-start justify-between">
                <TokenIcon slug={p.slug} symbol={p.symbol} size={48} className="rounded-2xl" />
                <span className={`h-2 w-2 rounded-full ${RARITY_STYLE[p.rarity].dot}`} aria-hidden="true" />
              </div>
              <div className="mt-3 truncate font-semibold">{p.name.replace(/^Mock /, "")}</div>
              <div className="mono text-xs text-ink-soft">${p.symbol}</div>
              <div className="mt-2 flex items-center justify-between">
                <RarityBadge rarity={p.rarity} />
                <span className="mono text-xs">{pct(p.odds)}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function PrizeDetail({ p, explorer }: { p: PrizeView; explorer?: string }) {
  const left = p.amount > 0n ? p.stock / p.amount : 0n;
  return (
    <div className="flex flex-wrap items-center gap-5 rounded-3xl border border-line bg-card/80 p-5" data-testid="prize-detail">
      <TokenIcon slug={p.slug} symbol={p.symbol} size={64} className="rounded-2xl" />
      <div className="min-w-0 flex-1 basis-40">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-2xl font-extrabold">{p.name.replace(/^Mock /, "")}</h2>
          <RarityBadge rarity={p.rarity} />
        </div>
        <p className="mono text-sm text-ink-soft">${p.symbol}</p>
      </div>
      <dl className="grid shrink-0 grid-cols-3 gap-5 text-sm">
        <div>
          <dt className="eyebrow">You get</dt>
          <dd className="mt-1 font-semibold">{fmtToken(p.amount, p.decimals)}</dd>
        </div>
        <div>
          <dt className="eyebrow">Chance</dt>
          <dd className="mt-1 font-semibold">{pct(p.odds)}</dd>
        </div>
        <div>
          <dt className="eyebrow">In stock</dt>
          <dd className="mt-1 font-semibold">{left.toString()}</dd>
        </div>
      </dl>
      {explorer && (
        <a className="text-xs text-ink-soft underline" href={`${explorer}/token/${p.token}`} target="_blank" rel="noreferrer noopener">
          Token contract
        </a>
      )}
    </div>
  );
}

function SpinPanel({ ctl }: { ctl: SpinControl }) {
  const s = usePool();
  const ethUsd = useEthUsd();
  const [sound, setSound] = useSound();
  const { count, setCount, reason, go } = ctl;
  const pool = s.pool;
  const live = s.status === "ready" && pool && pool.version > 0;
  const total = live ? pool.price * BigInt(count) : 0n;
  const working = Boolean(s.busy) || s.stage !== "idle";

  return (
    <div className="rounded-3xl border border-line bg-card p-5 shadow-[0_16px_50px_rgba(52,32,128,0.12)]" data-testid="spin-panel">
      <div className="flex items-baseline justify-between">
        <h2 className="flex items-center gap-2 font-display text-2xl font-extrabold">
          Spin
          <button type="button" className="btn btn-ghost btn-sm !min-h-8 !min-w-8 !px-0" aria-pressed={sound} aria-label={sound ? "Turn sound off" : "Turn sound on"} title={sound ? "Sound on" : "Sound off"} onClick={() => setSound(!sound)} data-testid="sound-toggle">
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 7.5h3l4-3.5v12l-4-3.5H3z" fill="currentColor" fillOpacity={sound ? 0.25 : 0} />
              {sound ? <path d="M13 7a4 4 0 0 1 0 6M15.3 4.8a7 7 0 0 1 0 10.4" /> : <path d="M13.5 7.5l4 5M17.5 7.5l-4 5" />}
            </svg>
          </button>
        </h2>
        {live && (
          <span className="mono text-sm text-ink-soft">
            {fmtEth(pool.price)} ETH / spin{usd(pool.price, ethUsd) ? ` · ${usd(pool.price, ethUsd)}` : ""}
          </span>
        )}
      </div>

      <fieldset className="mt-4">
        <legend className="eyebrow">How many spins?</legend>
        <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup">
          {([1, 3, 5] as const).map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={count === n}
              onClick={() => setCount(n)}
              disabled={working}
              data-testid={`count-${n}`}
              className={`min-h-12 rounded-2xl border-2 font-display text-xl font-extrabold transition active:scale-95 disabled:opacity-60 ${count === n ? "border-ink bg-lilac shadow-[0_3px_0_var(--ink)]" : "border-line hover:-translate-y-0.5 hover:border-ink-soft"}`}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>

      {live && (
        <dl className="mt-5 grid gap-2 text-sm">
          <Row k={`Spin price × ${count}`} v={`${fmtEth(total)} ETH`} />
          <Row k="Randomness fee" v="Free" hint="The reveal and payout gas is paid by InkSpin." />
          <Row k="Network fee" v="Set by your wallet" hint="A fraction of a cent on Ink." />
          <div className="mt-1 flex items-baseline justify-between border-t border-line pt-3">
            <dt className="font-semibold">Total</dt>
            <dd className="text-right">
              <span className="font-display text-xl font-extrabold" data-testid="spin-total">
                {fmtEth(total)} ETH
              </span>
              {usd(total, ethUsd) && <span className="block text-xs text-ink-soft">≈ {usd(total, ethUsd)}</span>}
            </dd>
          </div>
        </dl>
      )}

      <div className="mt-5">
        {s.wallet.connected || !live ? (
          <button type="button" className={`btn btn-primary w-full ${!reason && !working ? "btn-shine" : ""}`} disabled={Boolean(reason) || working} onClick={go} data-testid="spin-button">
            {working ? (
              <>
                <span className="spinner" aria-hidden="true" /> {s.stage === "wallet" ? "Confirm in wallet" : s.stage === "revealing" ? "Revealing…" : "Working…"}
              </>
            ) : live ? (
              `Spin${count > 1 ? ` ×${count}` : ""} · ${fmtEth(total)} ETH`
            ) : (
              "Spin"
            )}
          </button>
        ) : (
          <div className="flex flex-col items-stretch gap-2">
            <WalletButton className="[&>button]:w-full [&>button]:!min-h-14" />
          </div>
        )}
        <p className="mt-2 min-h-5 text-sm text-ink-soft" role="status" aria-live="polite" data-testid="spin-status">
          {s.busy ?? (reason && s.wallet.connected ? reason : "")}
        </p>
        {s.error && (
          <p className="mt-1 rounded-xl bg-[#ffe3da] p-3 text-sm text-[#7a2a14]" role="alert" data-testid="spin-error">
            {s.error}
          </p>
        )}
      </div>

      <div className="mt-5 rounded-2xl bg-lilac/60 p-4 text-sm">
        <p className="font-semibold">Where your ETH goes</p>
        <p className="mt-1 text-ink-soft">It’s held by the pool contract until your prizes are paid. Then it becomes pool revenue, which restocks prizes and runs InkSpin. If the randomness is never revealed, you get it all back plus a penalty.</p>
      </div>

    </div>
  );
}

function Row({ k, v, hint }: { k: string; v: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt>
        {k}
        {hint && <span className="block text-xs text-ink-soft">{hint}</span>}
      </dt>
      <dd className="mono text-right">{v}</dd>
    </div>
  );
}

function YourSpins() {
  const s = usePool();
  const store = poolStore();
  const me = s.player;
  if (!me) return null;
  return (
    <section className="rounded-3xl border border-line bg-card/80 p-5" aria-labelledby="yours" data-testid="your-spins">
      <div className="flex items-center justify-between">
        <h2 id="yours" className="font-display text-xl font-extrabold">
          Your spins
        </h2>
        <span className="text-sm text-ink-soft">{fmtEth(me.ethBalance)} ETH in wallet</span>
      </div>
      {me.refundable > 0n && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-mint-deep/40 bg-mint/20 p-4">
          <p className="text-sm">
            <b>{fmtEth(me.refundable)} ETH</b> refunded to you and ready to withdraw.
          </p>
          <button type="button" className="btn btn-sm" disabled={Boolean(s.busy)} onClick={() => void store.withdrawRefund()} data-testid="withdraw-refund">
            Withdraw
          </button>
        </div>
      )}
      {me.spins.length === 0 ? (
        <p className="mt-4 text-sm text-ink-soft">No spins yet. Your prizes will show up here.</p>
      ) : (
        <ul className="mt-4 grid gap-3">
          {me.spins.map((sp) => (
            <SpinCard key={sp.id} sp={sp} onRefund={() => void store.refund(sp.id)} busy={Boolean(s.busy)} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SpinCard({ sp, onRefund, busy }: { sp: SpinView; onRefund: () => void; busy: boolean }) {
  const label = { revealing: "Revealing…", settling: "Paying out…", settled: "Paid to your wallet", refundable: "Randomness missed: refund due", refunded: "Refunded" }[sp.state];
  return (
    <li className="slide-in rounded-2xl border border-line p-4" data-testid="spin-card" data-state={sp.state}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-semibold">
          Spin #{sp.id} · {sp.count} pull{sp.count > 1 ? "s" : ""}
        </span>
        <span className={`text-xs font-semibold ${sp.state === "settled" ? "text-mint-deep" : sp.state === "refundable" ? "text-persimmon" : "text-ink-soft"}`}>{label}</span>
      </div>
      {sp.state === "settled" && (
        <ul className="mt-3 flex flex-wrap gap-2" data-testid="spin-prizes">
          {sp.pulls.map((p) => (
            <li key={p.pull} className={`inline-flex items-center gap-2 rounded-2xl border px-2.5 py-1.5 ${p.prize.rarity === "Legendary" ? "border-gold bg-[#fff2cc]" : "border-line"}`}>
              <TokenIcon slug={p.prize.slug} symbol={p.prize.symbol} size={24} />
              <span className="text-sm font-semibold">
                {fmtToken(p.prize.amount, p.prize.decimals)} {p.prize.symbol}
              </span>
              <RarityBadge rarity={p.prize.rarity} />
            </li>
          ))}
        </ul>
      )}
      {(sp.state === "revealing" || sp.state === "settling") && (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-lilac">
          <div className="h-full w-1/3 animate-[pulse_1.2s_ease-in-out_infinite] rounded-full bg-violet" />
        </div>
      )}
      {sp.state === "refundable" && (
        <button type="button" className="btn btn-sm mt-3" disabled={busy} onClick={onRefund} data-testid="refund-spin">
          Refund {fmtEth(sp.paid)} ETH + penalty
        </button>
      )}
    </li>
  );
}

function Fairness() {
  const s = usePool();
  return (
    <details className="group rounded-3xl border border-line bg-card/80 p-5">
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
        How spins stay fair
        <span className="text-ink-soft transition group-open:rotate-180" aria-hidden="true">
          ⌄
        </span>
      </summary>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-ink-soft">
        <p>Each spin uses a secret that was committed on chain before you spun, mixed with the hash of the next Ink block, which didn’t exist yet. Nobody can choose your result.</p>
        <p>Once revealed, anyone can recompute every prize from the published word and odds. If a reveal is missed, the spin is refunded in full plus a penalty from the operator’s bond.</p>
        {s.dep && s.explorer && (
          <p className="flex flex-wrap gap-3">
            <a className="underline" href={`${s.explorer}/address/${s.dep.pool}`} target="_blank" rel="noreferrer noopener">
              Pool contract
            </a>
            <a className="underline" href={`${s.explorer}/address/${s.dep.random}`} target="_blank" rel="noreferrer noopener">
              Randomness contract
            </a>
          </p>
        )}
        {s.dep && <p className="mono text-xs">Pool {short(s.dep.pool)}</p>}
      </div>
    </details>
  );
}

const FAQ: [string, string][] = [
  ["Where does my money go when I spin?", "Into the pool contract, held until your prizes are paid. Then it’s pool revenue. No one can withdraw the ETH of a spin that hasn’t settled."],
  ["Can I get a refund?", "If your spin’s randomness isn’t revealed within its window (about 2 hours), anyone can trigger a refund of the full price plus a penalty paid from the operator’s bond. Otherwise spins are final, like any prize machine."],
  ["How long until I get my prizes?", "Usually a few seconds. InkSpin reveals and pays automatically; prizes are sent straight to your wallet."],
  ["What are my chances?", "Shown on every prize: weight divided by the total. They’re published on the pool contract and can’t change while any spin is in flight."],
  ["What if a prize runs out?", "The pool only accepts a spin when it holds enough of every prize to pay the largest one for every spin in flight. If stock is low, spinning pauses until it’s restocked."],
  ["Can you pick what I get?", "No. The secret was committed before your spin and the block hash didn’t exist yet. The operator can only fail to reveal, which refunds you with a penalty."],
  ["Is this an investment?", "No. It’s a game of chance. Prizes can be worth less than the spin price and token values move. Only spin what you’re happy to spend."],
];

function Faq() {
  return (
    <section className="mt-12" aria-labelledby="faq">
      <h2 id="faq" className="font-display text-2xl font-extrabold">
        Questions about your money
      </h2>
      <div className="mt-4 grid gap-2">
        {FAQ.map(([q, a]) => (
          <details key={q} className="group rounded-2xl border border-line bg-card/80 px-4 py-3">
            <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
              {q}
              <span className="text-ink-soft transition group-open:rotate-180" aria-hidden="true">
                ⌄
              </span>
            </summary>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">{a}</p>
          </details>
        ))}
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        More in <Link href="/how-it-works" className="underline">How it works</Link>, the <Link href="/terms" className="underline">Terms</Link> and <Link href="/support" className="underline">Support</Link>.
      </p>
    </section>
  );
}

function Ack({ onDone }: { onDone: (ok: boolean) => void }) {
  const [c, setC] = useState([false, false, false]);
  const items = [
    "I am 18 or older, and paid games of chance are allowed where I live.",
    <>
      I’ve read the <Link href="/terms" className="underline" target="_blank">Terms</Link> and <Link href="/privacy" className="underline" target="_blank">Privacy Policy</Link>.
    </>,
    "I understand every spin is chance, prizes can be worth less than the price, and money spent on spins is spent, not invested.",
  ];
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="ack-title" data-testid="ack-dialog">
      <div className="w-full max-w-md rounded-3xl border border-line bg-card p-6 shadow-2xl">
        <h2 id="ack-title" className="font-display text-xl font-extrabold">
          Before you spin
        </h2>
        <p className="mt-1 text-sm text-ink-soft">InkSpin is a paid, chance-based game. Please confirm three things.</p>
        <div className="mt-4 grid gap-2">
          {items.map((t, i) => (
            <label key={i} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#6038EB]" checked={c[i]} onChange={(e) => setC(c.map((v, j) => (j === i ? e.target.checked : v)))} data-testid={`ack-${i}`} />
              <span>{t}</span>
            </label>
          ))}
        </div>
        <p className="mt-3 text-xs text-ink-soft">Spins aren’t offered in Pakistan. InkSpin is independent and not affiliated with Ink or Kraken.</p>
        <div className="mt-5 flex gap-2">
          <button type="button" className="btn btn-primary flex-1 !min-h-12 !text-base" disabled={!c.every(Boolean)} onClick={() => onDone(true)} data-testid="ack-continue">
            {c.every(Boolean) ? "Continue to spin" : "Tick all three to continue"}
          </button>
          <button type="button" className="btn !min-h-12" onClick={() => onDone(false)}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
