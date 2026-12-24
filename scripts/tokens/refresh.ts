/**
 * tokens:refresh — read-only candidate ranking for Ink (57073) and a dated operator report.
 *
 *   tsx scripts/tokens/refresh.ts [--offline] [--out reports/] [--config filters.json]
 *     [--min-history-days 7] [--min-liquidity-usd 10000] [--min-volume-usd 5000]
 *     [--no-provenance] [--exclude-flagged] [--gt-pages 10] [--enrich-top 20]
 *     [--save-fixtures] [--date YYYY-MM-DD] [--no-cache]
 *
 * It never writes a manifest and never changes a live run.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { flagBool, flagNumber, flagString, isoDate, parseArgs } from "./lib/args";
import { FixtureFetcher, NetworkFetcher, saveHttpFixtures, type Fetcher } from "./lib/http";
import { trimProviderBody } from "./lib/providers";
import type { ReviewFilters } from "./lib/ranking";
import { renderRefreshMarkdown, runRefresh } from "./lib/refresh-run";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "../..");
export const HTTP_FIXTURE_DIR = join(ROOT, "fixtures/tokens/http");

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const offline = flagBool(args, "offline");
  const outDir = resolve(flagString(args, "out") ?? join(ROOT, "reports"));
  const now = new Date();

  let filters: Partial<ReviewFilters> = {};
  const configPath = flagString(args, "config");
  if (configPath) filters = JSON.parse(readFileSync(resolve(configPath), "utf8")) as Partial<ReviewFilters>;
  const set = <K extends keyof ReviewFilters>(k: K, v: ReviewFilters[K] | undefined) => {
    if (v !== undefined) filters[k] = v;
  };
  set("minHistoryDays", flagNumber(args, "min-history-days"));
  set("minLiquidityUsd", flagNumber(args, "min-liquidity-usd"));
  set("minVolume24hUsd", flagNumber(args, "min-volume-usd"));
  set("communitySlots", flagNumber(args, "community-slots"));
  if (flagBool(args, "no-provenance")) filters.requireProvenance = false;
  if (flagBool(args, "exclude-flagged")) filters.excludeFlagged = true;

  let fetcher: Fetcher;
  let fixtures: { synthetic: boolean; capturedAt: string; note: string } | undefined;
  if (offline) {
    const f = new FixtureFetcher(HTTP_FIXTURE_DIR);
    fixtures = { synthetic: f.index.synthetic, capturedAt: f.index.capturedAt, note: f.index.note };
    fetcher = f;
  } else {
    fetcher = new NetworkFetcher({ cacheDir: flagBool(args, "no-cache") ? undefined : join(HERE, ".cache") });
  }

  const report = await runRefresh({
    fetcher,
    filters,
    now,
    gtPages: flagNumber(args, "gt-pages"),
    enrichTop: flagNumber(args, "enrich-top"),
    fixtures,
    log: (m) => console.error(`[refresh] ${m}`),
  });

  if (!offline && flagBool(args, "save-fixtures") && fetcher instanceof NetworkFetcher) {
    saveHttpFixtures(HTTP_FIXTURE_DIR, fetcher.captured, trimProviderBody, "Real provider responses captured by tokens:refresh / tokens:verify --save-fixtures, trimmed to the fields the parsers read. Values are unmodified.");
    console.error(`[refresh] saved ${fetcher.captured.size} fixture bodies to ${HTTP_FIXTURE_DIR}`);
  }

  mkdirSync(outDir, { recursive: true });
  const stem = `tokens-refresh-${flagString(args, "date") ?? isoDate(now)}${offline ? "-offline" : ""}`;
  writeFileSync(join(outDir, `${stem}.json`), JSON.stringify(report, null, 2) + "\n");
  writeFileSync(join(outDir, `${stem}.md`), renderRefreshMarkdown(report));

  const p = report.proposal;
  console.log(`universe: ${report.universe.label} · pools ${report.pools.total} · tokens ranked ${report.ranking.length}`);
  console.log(`proposed community assets: ${p.community.length}/${p.requiredCommunity}${p.shortfall ? ` (SHORTFALL ${p.shortfall} — thresholds not lowered)` : ""}`);
  for (const c of p.community) console.log(`  ${String(c.position).padStart(2)}. ${c.symbol.padEnd(10)} ${c.address}  vol $${c.volume24hUsd.toFixed(0)}  liq $${c.liquidityUsd.toFixed(0)}${c.inSeed ? "  [seed]" : ""}`);
  console.log(`report: ${join(outDir, stem)}.{json,md}`);
  if (report.pools.total === 0) process.exitCode = 2;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
