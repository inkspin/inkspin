import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { campaignInputFromEvidence, checkCampaignManifest } from "../../scripts/tokens/lib/campaign-gate";
import { FixtureFetcher, type Fetcher } from "../../scripts/tokens/lib/http";
import { renderRefreshMarkdown, runRefresh } from "../../scripts/tokens/lib/refresh-run";
import { fixtureRpc, loadRpcFixture, type RpcClient } from "../../scripts/tokens/lib/rpc";
import { SEED_ROWS } from "../../scripts/tokens/lib/seed";
import { decideStatus, renderVerifyMarkdown, runVerify, circleListsInkUsdc, type VerifyRow } from "../../scripts/tokens/lib/verify-run";
import { forbidNetwork } from "./helpers";

beforeAll(forbidNetwork);

const ROOT = resolve(__dirname, "../..");
const HTTP = join(ROOT, "fixtures/tokens/http");
const RPC = join(ROOT, "fixtures/tokens/rpc");
const now = new Date("2026-12-24T12:00:00Z");
function withoutStatus(row: VerifyRow): Omit<VerifyRow, "status" | "statusReasons"> {
  const copy: Partial<VerifyRow> = { ...row };
  delete copy.status;
  delete copy.statusReasons;
  return copy as Omit<VerifyRow, "status" | "statusReasons">;
}

describe("tokens:refresh offline from saved fixtures", () => {
  it("produces a labelled, proposal-only report with a diff against the seed", async () => {
    const fetcher = new FixtureFetcher(HTTP);
    const report = await runRefresh({ fetcher, now, fixtures: { synthetic: fetcher.index.synthetic, capturedAt: fetcher.index.capturedAt, note: fetcher.index.note } });
    expect(report.mode).toBe("offline");
    expect(report.automaticRotation).toBe(false);
    expect(report.universe.label).toBe("sampled universe");
    expect(report.pools.total).toBeGreaterThan(50);
    expect(report.proposal.status).toBe("proposal-only");

    // one provider per pool id
    const ids = new Set<string>();
    for (const t of report.ranking) for (const p of t.pools) ids.add(`${p.id}:${p.provider}`);
    const providersPerPool = new Map<string, Set<string>>();
    for (const k of ids) {
      const [id, provider] = k.split(":");
      providersPerPool.set(id, (providersPerPool.get(id) ?? new Set()).add(provider));
    }
    expect([...providersPerPool.values()].every((s) => s.size === 1)).toBe(true);

    // majors are reserved, never proposed as community assets
    const majors = SEED_ROWS.filter((r) => r.group === "major").map((r) => r.address);
    expect(report.proposal.majors.map((m) => m.address)).toEqual(majors);
    expect(report.proposal.community.some((c) => majors.includes(c.address))).toBe(false);
    // every proposed asset passes every default filter
    for (const c of report.proposal.community) {
      expect(c.volume24hUsd).toBeGreaterThanOrEqual(5_000);
      expect(c.liquidityUsd).toBeGreaterThanOrEqual(10_000);
      expect(c.historyDays).toBeGreaterThanOrEqual(7);
    }
    expect(report.proposal.community.length + report.proposal.shortfall).toBe(10);
    // every seed row appears in the diff exactly once
    for (const r of SEED_ROWS) expect(report.proposal.diffVsSeed.filter((d) => d.address === r.address)).toHaveLength(1);
    // native ETH is never ranked
    expect(report.ranking.some((t) => /^0x0{40}$/.test(t.address))).toBe(false);

    const md = renderRefreshMarkdown(report);
    expect(md).toContain("OFFLINE RUN");
    expect(md).toContain("Proposal only");
    expect(md).toContain("Differences from the design seed");
  });

  it("reports a shortfall when stricter thresholds leave fewer than ten assets", async () => {
    const report = await runRefresh({ fetcher: new FixtureFetcher(HTTP), now, filters: { minVolume24hUsd: 1e12 } });
    expect(report.proposal.community).toHaveLength(0);
    expect(report.proposal.shortfall).toBe(10);
    expect(renderRefreshMarkdown(report)).toContain("SHORTFALL: 10");
  });

  it("degrades to 'no data' without inventing numbers when every source fails", async () => {
    const dead: Fetcher = { mode: "offline", get: async (url) => ({ url, ok: false, stale: false, error: "down" }) };
    const report = await runRefresh({ fetcher: dead, now });
    expect(report.universe.label).toBe("no data");
    expect(report.ranking).toHaveLength(0);
    expect(report.proposal.shortfall).toBe(10);
    expect(report.proposal.majors.every((m) => m.volume24hUsd === null)).toBe(true);
  });

  it("runs end-to-end through the CLI", () => {
    const out = mkdtempSync(join(tmpdir(), "inkspin-refresh-"));
    execFileSync(join(ROOT, "node_modules/.bin/tsx"), ["scripts/tokens/refresh.ts", "--offline", "--out", out, "--date", "2099-01-01"], { cwd: ROOT, stdio: "pipe" });
    expect(readdirSync(out).sort()).toEqual(["tokens-refresh-2099-01-01-offline.json", "tokens-refresh-2099-01-01-offline.md"]);
    expect(JSON.parse(readFileSync(join(out, "tokens-refresh-2099-01-01-offline.json"), "utf8")).kind).toBe("inkspin.tokens-refresh");
  }, 60_000);
});

describe("tokens:verify offline from saved fixtures", () => {
  const clients = () => ({ primary: fixtureRpc(loadRpcFixture(join(RPC, "primary.json")), "fixture-primary"), secondary: fixtureRpc(loadRpcFixture(join(RPC, "secondary.json")), "fixture-secondary") });

  it("replays the evidence but marks every row unverified and pending review", async () => {
    const report = await runVerify({ ...clients(), fetcher: new FixtureFetcher(HTTP), offline: true, now });
    expect(report.rows).toHaveLength(5);
    expect(report.summary).toEqual({ verified: 0, unverified: 5, failed: 0 });
    for (const r of report.rows) {
      expect(r.status).toBe("unverified");
      expect(r.approval).toBe("pending-operator-review");
      expect(r.statusReasons[0]).toMatch(/offline run/);
      expect(r.chainId.primary).toBe(57073);
      expect(r.code.present).toBe(true);
      expect(r.code.codeHash).toMatch(/^0x[0-9a-f]{64}$/);
      expect(r.onchain.decimals).toBe(r.expectedDecimals);
      expect(r.transferTest.result).toBe("not-run");
      expect(r.sources).toContain(`https://explorer.inkonchain.com/token/${r.address}`);
      expect(r.sources).toContain(`https://scan.codex.io/ink/address/${r.address}`);
    }
    const row = (s: string) => report.rows.find((r) => r.uiSymbol === s)!;
    // raw onchain string is kept apart from the stable UI label
    expect(row("HKT").onchain.symbol.display).toBe("HKT");
    expect(row("HKT").uiSymbol).toBe("HKT");

    const md = renderVerifyMarkdown(report);
    expect(md).toContain("OFFLINE RUN");
    expect(md).not.toMatch(/\*\*verified\*\*/);

    // The campaign gate refuses an offline evidence report outright.
    const diags = checkCampaignManifest(campaignInputFromEvidence(report, {}, now));
    expect(diags.filter((d) => d.code === "NOT_VERIFIED")).toHaveLength(5);
    expect(diags.filter((d) => d.code === "NOT_APPROVED")).toHaveLength(5);
  });

  it("skips the fork instead of touching the network when offline", async () => {
    let started = false;
    const report = await runVerify({ ...clients(), fetcher: new FixtureFetcher(HTTP), offline: true, now, rows: SEED_ROWS.slice(0, 1), startFork: async () => { started = true; throw new Error("must not start"); } });
    expect(started).toBe(false);
    expect(report.forkTest).toMatchObject({ requested: true, ran: false });
  });

  it("marks rows unverified when the RPC is unreachable", async () => {
    const dead: RpcClient = { label: "dead", request: async () => { throw new Error("connection refused"); } };
    const report = await runVerify({ primary: dead, secondary: dead, fetcher: new FixtureFetcher(HTTP), offline: false, now, rows: SEED_ROWS.slice(0, 2) });
    expect(report.block).toBeNull();
    expect(report.rows.every((r) => r.status === "unverified" && r.code.present === null)).toBe(true);
  });

  it("fails a row with no code, a wrong chain, or decimals that differ from the manifest", async () => {
    const { primary, secondary } = clients();
    const override = (inner: RpcClient, fn: (method: string, params: unknown[]) => unknown | undefined): RpcClient => ({
      label: inner.label,
      request: async (m, p) => { const v = fn(m, p); return v !== undefined ? v : inner.request(m, p); },
    });
    // Reference fixtures are keyed by the full seed-address request, so run all rows and read one.
    const usdc = (r: Awaited<ReturnType<typeof runVerify>>) => r.rows.find((x) => x.uiSymbol === "HKT")!;
    const fetcher = new FixtureFetcher(HTTP);

    const noCode = usdc(await runVerify({ primary: override(primary, (m, p) => (m === "eth_getCode" && p[0] === "0xcf010ba185fd6ee6027b141e2c32614d673f8258" ? "0x" : undefined)), secondary, fetcher, offline: false, now }));
    expect(noCode.status).toBe("failed");
    expect(noCode.findings.map((f) => f.code)).toContain("no-code");

    const wrongChain = usdc(await runVerify({ primary: override(primary, (m) => (m === "eth_chainId" ? "0x1" : undefined)), secondary, fetcher, offline: false, now }));
    expect(wrongChain.status).toBe("failed");
    expect(wrongChain.findings.map((f) => f.code)).toContain("wrong-chain");

    const badDecimals = usdc(await runVerify({ primary, secondary, fetcher, offline: false, now, rows: SEED_ROWS.map((r) => (r.symbol === "HKT" ? { ...r, decimals: 6 } : r)) }));
    expect(badDecimals.status).toBe("failed");
    expect(badDecimals.findings.map((f) => f.code)).toContain("decimals-mismatch");

    const disagree = usdc(await runVerify({ primary, secondary: override(secondary, (m) => (m === "eth_getCode" ? "0x6001" : undefined)), fetcher, offline: false, now }));
    expect(disagree.status).toBe("failed");
    expect(disagree.findings.map((f) => f.code)).toContain("rpc-disagreement");

    // Same evidence, online, no fork test: complete but still not "verified".
    const noFork = usdc(await runVerify({ primary, secondary, fetcher, offline: false, now }));
    expect(noFork.status).toBe("unverified");
    expect(noFork.statusReasons).toContain("fork transfer test not run (use --fork)");
    // ...a passed transfer test alone is not enough without an issuer reference; a failing one fails the row.
    const bare = withoutStatus(noFork);
    expect(decideStatus({ ...bare, transferTest: { ...bare.transferTest, ran: true, result: "passed" } }, false).status).toBe("unverified");
    expect(decideStatus({ ...bare, transferTest: { ...bare.transferTest, ran: true, result: "passed" } }, true).status).toBe("unverified");
    expect(decideStatus({ ...bare, transferTest: { ...bare.transferTest, ran: true, result: "failed", findings: [{ severity: "fail", code: "fee-on-transfer", message: "tax" }] } }, false).status).toBe("failed");
  });

  it("requires a canonical reference: community rows stay unverified without one", async () => {
    const { primary, secondary } = clients();
    const address = SEED_ROWS.find((r) => r.symbol === "HKT")!.address;
    const pass = (r: Awaited<ReturnType<typeof runVerify>>) => {
      const bare = withoutStatus(r.rows.find((x) => x.address === address)!);
      return { row: bare, ...decideStatus({ ...bare, transferTest: { ...bare.transferTest, ran: true, result: "passed" } }, false) };
    };
    const without = pass(await runVerify({ primary, secondary, fetcher: new FixtureFetcher(HTTP), offline: false, now }));
    expect(without.status).toBe("unverified");
    expect(without.reasons.join()).toMatch(/no issuer or canonical project reference/);
    const withRef = pass(await runVerify({ primary, secondary, fetcher: new FixtureFetcher(HTTP), offline: false, now, references: { [address]: { url: "https://project.example/contract" } } }));
    expect(withRef.status).toBe("verified");
    expect(withRef.row.identity.find((c) => c.kind === "canonical")?.source).toMatch(/attested by the operator/);
  });

  it("matches Circle's list only on the row labelled Ink", () => {
    const a = "0x2d270e6886d130d724215a266106e6832161eaed";
    expect(circleListsInkUsdc(`| Ink | [\`0x2D270e6886d130D724215A266106e6832161EAEd\`](x) |`, a)).toBe(true);
    expect(circleListsInkUsdc(`| Ink Testnet | \`${a}\` |`, a)).toBe(false);
    expect(circleListsInkUsdc(`| Base | \`${a}\` |`, a)).toBe(false);
  });

  it("runs end-to-end through the CLI", () => {
    const out = mkdtempSync(join(tmpdir(), "inkspin-verify-"));
    execFileSync(join(ROOT, "node_modules/.bin/tsx"), ["scripts/tokens/verify.ts", "--offline", "--out", out, "--date", "2099-01-01"], { cwd: ROOT, stdio: "pipe" });
    const file = join(out, "tokens-verify-2099-01-01-offline.json");
    expect(existsSync(file)).toBe(true);
    const report = JSON.parse(readFileSync(file, "utf8"));
    expect(report.summary).toEqual({ verified: 0, unverified: 5, failed: 0 });
  }, 60_000);
});
