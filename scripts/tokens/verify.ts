/**
 * tokens:verify — read-only evidence report for the 14 seed rows on Ink (57073).
 *
 *   tsx scripts/tokens/verify.ts [--rpc URL] [--rpc-secondary URL] [--offline] [--fork]
 *     [--out reports/] [--references refs.json] [--upgrade-scan-chunks 3] [--holder SYMBOL=0x…] [--anvil PATH]
 *     [--save-fixtures] [--date YYYY-MM-DD]
 *
 * Never sends a transaction to a public network. `--fork` runs transfers on a local anvil fork only.
 * Never approves anything: every row is written as "pending-operator-review".
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flagBool, flagNumber, flagString, isoDate, parseArgs } from "./lib/args";
import { startAnvilFork } from "./lib/fork";
import { FixtureFetcher, NetworkFetcher, saveHttpFixtures, type Fetcher } from "./lib/http";
import { trimProviderBody } from "./lib/providers";
import { fixtureRpc, httpRpc, loadRpcFixture, recordingRpc, saveRpcFixture, type RpcClient, type RpcFixture } from "./lib/rpc";
import { INK_CHAIN_ID, INK_RPC_PRIMARY, INK_RPC_SECONDARY, SEED_ROWS } from "./lib/seed";
import { renderVerifyMarkdown, runVerify } from "./lib/verify-run";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
const HTTP_FIXTURE_DIR = join(ROOT, "fixtures/tokens/http");
const RPC_FIXTURE_DIR = join(ROOT, "fixtures/tokens/rpc");

/** Keep only short windows around the seed addresses in large text pages (Circle, Ink docs). */
function trimBody(url: string, text: string): string {
  if (new URL(url).host.startsWith("api.")) return trimProviderBody(url, text);
  if (url.endsWith(".md")) {
    return text.split("\n").filter((l) => SEED_ROWS.some((r) => l.toLowerCase().includes(r.address))).join("\n") + "\n";
  }
  const lower = text.toLowerCase();
  const parts: string[] = [];
  for (const r of SEED_ROWS) {
    let i = lower.indexOf(r.address);
    while (i >= 0) {
      parts.push(text.slice(Math.max(0, i - 120), i + 42 + 120).replace(/\s+/g, " "));
      i = lower.indexOf(r.address, i + 42);
    }
  }
  return parts.join("\n…\n") + "\n";
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const offline = flagBool(args, "offline");
  const wantFork = flagBool(args, "fork");
  const outDir = resolve(flagString(args, "out") ?? join(ROOT, "reports"));
  const primaryUrl = flagString(args, "rpc") ?? INK_RPC_PRIMARY;
  const secondaryUrl = flagString(args, "rpc-secondary") ?? (primaryUrl === INK_RPC_SECONDARY ? INK_RPC_PRIMARY : INK_RPC_SECONDARY);
  const now = new Date();

  let primary: RpcClient;
  let secondary: RpcClient | null;
  let fetcher: Fetcher;
  let fixtures: { capturedAt: string; note: string } | undefined;
  const recP: RpcFixture = {};
  const recS: RpcFixture = {};
  if (offline) {
    primary = fixtureRpc(loadRpcFixture(join(RPC_FIXTURE_DIR, "primary.json")), `fixture of ${INK_RPC_PRIMARY}`);
    secondary = fixtureRpc(loadRpcFixture(join(RPC_FIXTURE_DIR, "secondary.json")), `fixture of ${INK_RPC_SECONDARY}`);
    const f = new FixtureFetcher(HTTP_FIXTURE_DIR);
    fixtures = { capturedAt: f.index.capturedAt, note: f.index.note };
    fetcher = f;
  } else {
    primary = recordingRpc(httpRpc(primaryUrl), recP);
    secondary = recordingRpc(httpRpc(secondaryUrl), recS);
    fetcher = new NetworkFetcher({ cacheDir: join(HERE, ".cache") });
  }

  const holders: Record<string, string[]> = {};
  const h = flagString(args, "holder");
  if (h) {
    const [sym, addr] = h.split("=");
    if (!/^0x[0-9a-fA-F]{40}$/.test(addr ?? "")) throw new Error("--holder expects SYMBOL=0x…");
    holders[sym] = [addr.toLowerCase()];
  }
  let references: Record<string, { url: string; note?: string }> | undefined;
  const refPath = flagString(args, "references");
  if (refPath) {
    const raw = JSON.parse(readFileSync(resolve(refPath), "utf8")) as Record<string, { url: string; note?: string }>;
    references = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k.toLowerCase(), v]));
  }
  const foundry = join(homedir(), ".foundry/bin/anvil");
  const anvilBin = flagString(args, "anvil") ?? (existsSync(foundry) ? foundry : "anvil");

  const report = await runVerify({
    primary,
    secondary,
    fetcher,
    offline,
    now,
    upgradeScanChunks: flagNumber(args, "upgrade-scan-chunks"),
    startFork: wantFork ? (block) => startAnvilFork(primaryUrl, block, INK_CHAIN_ID, anvilBin) : undefined,
    holders,
    references,
    fixtures,
    log: (m) => console.error(`[verify] ${m}`),
  });

  if (!offline && flagBool(args, "save-fixtures")) {
    saveRpcFixture(join(RPC_FIXTURE_DIR, "primary.json"), recP);
    saveRpcFixture(join(RPC_FIXTURE_DIR, "secondary.json"), recS);
    if (fetcher instanceof NetworkFetcher) saveHttpFixtures(HTTP_FIXTURE_DIR, fetcher.captured, trimBody, "Real provider responses captured by tokens:refresh / tokens:verify --save-fixtures, trimmed to the fields the parsers read. Values are unmodified.");
    console.error(`[verify] saved RPC and HTTP fixtures under ${join(ROOT, "fixtures/tokens")}`);
  }

  mkdirSync(outDir, { recursive: true });
  const stem = `tokens-verify-${flagString(args, "date") ?? isoDate(now)}${offline ? "-offline" : ""}`;
  writeFileSync(join(outDir, `${stem}.json`), JSON.stringify(report, null, 2) + "\n");
  writeFileSync(join(outDir, `${stem}.md`), renderVerifyMarkdown(report));

  console.log(`block ${report.block ?? "unknown"} · fork test: ${report.forkTest.note}`);
  for (const r of report.rows) {
    console.log(`${r.uiSymbol.padEnd(7)} code=${r.code.present === null ? "?" : r.code.present ? "yes" : "NO "} symbol=${JSON.stringify(r.onchain.symbol.display)} dec=${r.onchain.decimals ?? "?"} proxy=${r.proxy.kind} transfer=${r.transferTest.result} -> ${r.status}`);
  }
  console.log(`verified ${report.summary.verified} · unverified ${report.summary.unverified} · failed ${report.summary.failed} · all rows pending-operator-review`);
  console.log(`report: ${join(outDir, stem)}.{json,md}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
