import type { Fetcher } from "./http";
import { safeJson } from "./http";
import { NOT_RUN, runTransferTest, type AnvilFork, type TransferTestResult } from "./fork";
import {
  EIP1967_ADMIN_SLOT, EIP1967_BEACON_SLOT, EIP1967_IMPLEMENTATION_SLOT, SELECTORS, UPGRADED_TOPIC, ZOS_ADMIN_SLOT, ZOS_IMPLEMENTATION_SLOT,
  addressFromWord, codeHash, decodeStringOrBytes32, decodeUint, displaySafe, minimalProxyTarget, scanPrivilegeSelectors, type SelectorHit,
} from "./onchain";
import { dsTokensUrl, gtPoolUrl, gtTokensMultiUrl, parseDsPairs, parseGtPool, parseGtTokensMulti, type GtTokenInfo, type NormalisedPool } from "./providers";
import { mapLimit, type RpcClient } from "./rpc";
import { INK_CHAIN_ID, INKU_REFERENCE_POOL_ID, SEED_EDITION_ID, SEED_ROWS, WETH_PREDEPLOY, codexAddressUrl, explorerTokenUrl, type SeedRow } from "./seed";
import { compareSymbol, foldName, foldSymbol, type SymbolMatch } from "./symbols";

export const CIRCLE_USDC_URL = "https://developers.circle.com/stablecoins/usdc-contract-addresses.md";
export const CIRCLE_USDC_PAGE = "https://developers.circle.com/stablecoins/usdc-contract-addresses";
export const INK_CONTRACTS_URL = "https://docs.inkonchain.com/useful-information/ink-contracts";

export type VerifyStatus = "verified" | "unverified" | "failed";

export interface Finding {
  severity: "fail" | "warn" | "info";
  code: string;
  message: string;
}

export interface IdentityCheck {
  source: string;
  kind: "canonical" | "market" | "manual";
  url: string;
  result: "match" | "mismatch" | "unavailable" | "manual-review";
  detail: string;
}

export interface VerifyRow {
  index: number;
  slug: string;
  /** Stable UI label from the edition design. */
  uiSymbol: string;
  uiName: string;
  address: string;
  group: "community" | "major";
  expectedDecimals: number;
  status: VerifyStatus;
  /** The script never approves. Only an operator can change this, by hand, in a campaign manifest. */
  approval: "pending-operator-review";
  statusReasons: string[];
  checkedAt: string;
  block: number | null;
  chainId: { primary: number | null; secondary: number | null; expected: number };
  code: { present: boolean | null; sizeBytes: number | null; codeHash: string | null; secondaryCodeHash: string | null };
  onchain: {
    /** Raw contract strings, kept apart from UI labels. `display` is a control-character-free copy. */
    name: { display: string | null; encoding: string; rawHex: string };
    symbol: { display: string | null; encoding: string; rawHex: string };
    decimals: number | null;
    totalSupply: string | null;
    symbolMatch: SymbolMatch | null;
    decimalsMatch: boolean | null;
  };
  proxy: {
    kind: "none" | "eip1967" | "eip1967-beacon" | "zos-legacy" | "eip1167-minimal";
    implementation: string | null;
    implementationCodeHash: string | null;
    admin: string | null;
    beacon: string | null;
    upgradeScan: { fromBlock: number; toBlock: number; events: { block: number; tx: string; implementation: string | null }[]; note: string } | null;
  };
  privileged: {
    heuristic: true;
    probes: Record<string, string | null>;
    scannedCodeOf: string | null;
    selectorHits: SelectorHit[];
    categories: string[];
  };
  identity: IdentityCheck[];
  transferTest: TransferTestResult;
  findings: Finding[];
  residualRisks: string[];
  sources: string[];
}

export interface VerifyReport {
  kind: "inkspin.tokens-verify";
  version: 1;
  generatedAt: string;
  mode: "online" | "offline";
  fixtures: { capturedAt: string; note: string } | null;
  chainId: number;
  seedEdition: string;
  rpc: { primary: string; secondary: string | null };
  block: number | null;
  forkTest: { requested: boolean; ran: boolean; note: string };
  summary: Record<VerifyStatus, number>;
  rows: VerifyRow[];
  httpSources: { url: string; ok: boolean; origin: string | null; fetchedAt: string | null; error: string | null }[];
  meaning: string[];
}

export interface VerifyOptions {
  primary: RpcClient;
  secondary: RpcClient | null;
  fetcher: Fetcher;
  offline: boolean;
  now?: Date;
  rows?: SeedRow[];
  /** Number of 1000-block windows scanned for proxy upgrade events (public RPC caps a range at 1000). */
  upgradeScanChunks?: number;
  /** Starts the local fork once the pinned block is known. Absent = no transfer test. */
  startFork?: (block: number) => Promise<AnvilFork>;
  holders?: Record<string, string[]>;
  /**
   * Operator-supplied canonical references (lowercase address -> issuer/project publication the operator
   * personally compared). Recorded as an attestation; the script does not fetch or judge it.
   */
  references?: Record<string, { url: string; note?: string }>;
  fixtures?: { capturedAt: string; note: string };
  log?: (m: string) => void;
}

const hex = (n: number) => "0x" + n.toString(16);

async function tryReq<T = unknown>(rpc: RpcClient, method: string, params: unknown[]): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  try {
    return { ok: true, value: (await rpc.request(method, params)) as T };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

interface Market {
  gt: Map<string, GtTokenInfo> | null;
  gtUrl: string;
  ds: Map<string, NormalisedPool[]> | null;
  dsUrl: string;
  inkuPool: NormalisedPool | null;
  inkuPoolError: string | null;
  circleText: string | null;
  inkDocsText: string | null;
}

async function loadReferences(fetcher: Fetcher, rows: SeedRow[], http: VerifyReport["httpSources"]): Promise<Market> {
  const addrs = rows.map((r) => r.address);
  const get = async (url: string) => {
    const res = await fetcher.get(url);
    http.push({ url, ok: res.ok, origin: res.origin ?? null, fetchedAt: res.fetchedAt ?? null, error: res.error ?? null });
    return res;
  };
  const m: Market = { gt: null, gtUrl: gtTokensMultiUrl(addrs), ds: null, dsUrl: dsTokensUrl(addrs), inkuPool: null, inkuPoolError: null, circleText: null, inkDocsText: null };

  const gt = await get(m.gtUrl);
  if (gt.ok) {
    try {
      m.gt = new Map(parseGtTokensMulti(safeJson(gt.text)).map((t) => [t.address, t]));
    } catch (e) {
      http[http.length - 1].error = String(e);
    }
  }
  const ds = await get(m.dsUrl);
  if (ds.ok && ds.fetchedAt) {
    try {
      const map = new Map<string, NormalisedPool[]>();
      for (const p of parseDsPairs(safeJson(ds.text), ds.fetchedAt, false).pools) {
        for (const a of [p.base.address, p.quote.address]) map.set(a, [...(map.get(a) ?? []), p]);
      }
      m.ds = map;
    } catch (e) {
      http[http.length - 1].error = String(e);
    }
  }
  const pool = await get(gtPoolUrl(INKU_REFERENCE_POOL_ID));
  if (pool.ok && pool.fetchedAt) {
    try {
      m.inkuPool = parseGtPool(safeJson(pool.text), pool.fetchedAt, false);
    } catch (e) {
      m.inkuPoolError = e instanceof Error ? e.message : String(e);
    }
  } else m.inkuPoolError = pool.error ?? "unavailable";
  const circle = await get(CIRCLE_USDC_URL);
  if (circle.ok) m.circleText = circle.text ?? null;
  const ink = await get(INK_CONTRACTS_URL);
  if (ink.ok) m.inkDocsText = ink.text ?? null;
  return m;
}

/** True when a markdown table row labelled exactly "Ink" contains the address. */
export function circleListsInkUsdc(text: string, address: string): boolean {
  const a = address.toLowerCase();
  return text.split("\n").some((line) => /^\|\s*Ink\s*\|/.test(line) && line.toLowerCase().includes(a));
}

function identityChecks(row: SeedRow, onSymbol: string | null, onName: string | null, onDecimals: number | null, m: Market, refs: VerifyOptions["references"]): IdentityCheck[] {
  const out: IdentityCheck[] = [];
  const symFold = onSymbol ? foldSymbol(onSymbol) : null;

  // market: GeckoTerminal token record
  const g = m.gt?.get(row.address);
  if (!m.gt) out.push({ source: "GeckoTerminal token record", kind: "market", url: m.gtUrl, result: "unavailable", detail: "source could not be read" });
  else if (!g) out.push({ source: "GeckoTerminal token record", kind: "market", url: m.gtUrl, result: "unavailable", detail: "address not listed" });
  else {
    const symOk = symFold !== null && foldSymbol(g.symbol) === symFold;
    const decOk = g.decimals === null || onDecimals === null || g.decimals === onDecimals;
    out.push({
      source: "GeckoTerminal token record", kind: "market", url: m.gtUrl,
      result: symOk && decOk && onDecimals !== null ? "match" : symFold === null ? "unavailable" : "mismatch",
      detail: `listed as symbol "${g.symbol}", name "${g.name}", decimals ${g.decimals ?? "n/a"}${g.coingeckoCoinId ? `, coingecko id ${g.coingeckoCoinId}` : ""}`,
    });
  }

  // market: DEX Screener base-token record
  const pools = m.ds?.get(row.address) ?? [];
  const asToken = pools.map((p) => (p.base.address === row.address ? p.base : p.quote))[0];
  if (!m.ds) out.push({ source: "DEX Screener pair record", kind: "market", url: m.dsUrl, result: "unavailable", detail: "source could not be read" });
  else if (!asToken) out.push({ source: "DEX Screener pair record", kind: "market", url: m.dsUrl, result: "unavailable", detail: "no pair lists this address" });
  else {
    const symOk = symFold !== null && foldSymbol(asToken.symbol) === symFold;
    const nameNote = onName && foldName(asToken.name) !== foldName(onName) ? " (name differs from onchain name)" : "";
    out.push({ source: "DEX Screener pair record", kind: "market", url: m.dsUrl, result: symOk ? "match" : symFold === null ? "unavailable" : "mismatch", detail: `listed as symbol "${asToken.symbol}", name "${asToken.name}"${nameNote}` });
  }

  // row-specific canonical references
  if (row.symbol === "USDC") {
    out.push(
      m.circleText === null
        ? { source: "Circle USDC contract addresses", kind: "canonical", url: CIRCLE_USDC_PAGE, result: "unavailable", detail: "page could not be read" }
        : circleListsInkUsdc(m.circleText, row.address)
          ? { source: "Circle USDC contract addresses", kind: "canonical", url: CIRCLE_USDC_PAGE, result: "match", detail: 'address appears in the row labelled "Ink" (native USDC, mainnet list)' }
          : { source: "Circle USDC contract addresses", kind: "canonical", url: CIRCLE_USDC_PAGE, result: "mismatch", detail: 'address is NOT in the row labelled "Ink"' },
    );
  }
  if (row.symbol === "INKU") {
    const url = `https://www.geckoterminal.com/ink/pools/${INKU_REFERENCE_POOL_ID}`;
    out.push(
      !m.inkuPool
        ? { source: "GeckoTerminal reference pool (base token)", kind: "canonical", url, result: "unavailable", detail: m.inkuPoolError ?? "unavailable" }
        : m.inkuPool.base.address === row.address
          ? { source: "GeckoTerminal reference pool (base token)", kind: "canonical", url, result: "match", detail: `pool base token is ${m.inkuPool.base.address} ("${m.inkuPool.base.name}"). The pool id itself is never a reward address.` }
          : { source: "GeckoTerminal reference pool (base token)", kind: "canonical", url, result: "mismatch", detail: `pool base token is ${m.inkuPool.base.address}, not the candidate` },
    );
  }
  if (row.symbol === "WETH") {
    out.push({
      source: "OP Stack WETH predeploy address", kind: "canonical", url: "https://docs.inkonchain.com/useful-information/ink-contracts",
      result: row.address === WETH_PREDEPLOY ? "match" : "mismatch", detail: `candidate ${row.address === WETH_PREDEPLOY ? "equals" : "differs from"} ${WETH_PREDEPLOY}`,
    });
  }
  if (row.symbol === "USDT0" || row.symbol === "WETH") {
    out.push(
      m.inkDocsText === null
        ? { source: "Ink docs contract list", kind: "canonical", url: INK_CONTRACTS_URL, result: "unavailable", detail: "page could not be read" }
        : m.inkDocsText.toLowerCase().includes(row.address)
          ? { source: "Ink docs contract list", kind: "canonical", url: INK_CONTRACTS_URL, result: "match", detail: "address appears on the Ink docs contracts page" }
          : { source: "Ink docs contract list", kind: "canonical", url: INK_CONTRACTS_URL, result: "mismatch", detail: "address does not appear on the Ink docs contracts page" },
    );
  }
  const ref = refs?.[row.address];
  if (ref && /^https:\/\//.test(ref.url)) {
    out.push({ source: "Operator-supplied canonical reference (attested by the operator, not fetched by this script)", kind: "canonical", url: ref.url.slice(0, 300), result: "match", detail: (ref.note ?? "operator states the address was compared against this publication").slice(0, 300) });
  } else if (!out.some((c) => c.kind === "canonical")) {
    out.push({
      source: row.group === "major" ? "Issuer reference" : "Project's own reference", kind: "manual", url: explorerTokenUrl(row.address), result: "manual-review",
      detail: "no issuer/canonical project publication is checked automatically for this row; the operator must compare the contract against the issuer's or project's own channel and pass it with --references",
    });
  }
  out.push({ source: "Ink explorer (Blockscout)", kind: "manual", url: explorerTokenUrl(row.address), result: "manual-review", detail: "open and compare; the explorer API sits behind a browser challenge and is not fetched by this script" });
  out.push({ source: "Codex Scan", kind: "manual", url: codexAddressUrl(row.address), result: "manual-review", detail: "open and compare; no documented public API was used" });
  return out;
}

/** Pure: derive the row status from collected evidence. */
export function decideStatus(row: Omit<VerifyRow, "status" | "statusReasons">, offline: boolean): { status: VerifyStatus; reasons: string[] } {
  const fails = [...row.findings, ...row.transferTest.findings].filter((f) => f.severity === "fail");
  const reasons: string[] = [];
  if (offline) {
    reasons.push("offline run: evidence was replayed from saved fixtures, nothing was checked against the live chain");
    for (const f of fails) reasons.push(`(from fixture) ${f.message}`);
    return { status: "unverified", reasons };
  }
  if (fails.length) return { status: "failed", reasons: fails.map((f) => f.message) };

  if (row.chainId.primary !== row.chainId.expected) reasons.push("primary RPC chain id not confirmed");
  if (row.chainId.secondary !== row.chainId.expected) reasons.push("secondary RPC chain id not confirmed");
  if (row.code.present !== true) reasons.push("deployed code not confirmed");
  if (row.code.secondaryCodeHash === null) reasons.push("code hash not cross-checked on the secondary RPC");
  if (row.onchain.symbol.display === null || row.onchain.name.display === null) reasons.push("name/symbol could not be read");
  if (row.onchain.decimalsMatch !== true) reasons.push("decimals not confirmed");
  if (row.onchain.symbolMatch === null) reasons.push("symbol not compared");
  if (row.proxy.kind !== "none" && !row.proxy.implementationCodeHash) reasons.push("proxy implementation code hash not obtained");
  const market = row.identity.filter((c) => c.kind === "market");
  if (!market.some((c) => c.result === "match")) reasons.push("no independent market source matched the onchain identity");
  if (!row.identity.some((c) => c.kind === "canonical" && c.result === "match")) reasons.push("no issuer or canonical project reference was matched (automatic references exist only for USDC, USDT0, WETH and INKU; supply --references for the rest)");
  for (const c of row.identity.filter((c) => c.kind === "canonical" && c.result === "unavailable")) reasons.push(`canonical reference unavailable: ${c.source}`);
  if (row.transferTest.result !== "passed") reasons.push(row.transferTest.result === "not-run" ? "fork transfer test not run (use --fork)" : `fork transfer test ${row.transferTest.result}: ${row.transferTest.note}`);
  return { status: reasons.length ? "unverified" : "verified", reasons };
}

async function verifyRow(row: SeedRow, o: VerifyOptions, ctx: { block: number | null; chain: { primary: number | null; secondary: number | null }; market: Market; checkedAt: string }): Promise<Omit<VerifyRow, "status" | "statusReasons">> {
  const { primary, secondary } = o;
  const tag = ctx.block !== null ? hex(ctx.block) : "latest";
  const findings: Finding[] = [];
  const risks: string[] = [];
  const fail = (code: string, message: string) => findings.push({ severity: "fail", code, message });
  const warn = (code: string, message: string) => findings.push({ severity: "warn", code, message });
  const info = (code: string, message: string) => findings.push({ severity: "info", code, message });
  const call = async (to: string, data: string) => {
    const r = await tryReq<string>(primary, "eth_call", [{ to, data }, tag]);
    return r.ok ? r.value : null;
  };

  const out: Omit<VerifyRow, "status" | "statusReasons"> = {
    index: row.index, slug: row.slug, uiSymbol: row.symbol, uiName: row.name, address: row.address, group: row.group, expectedDecimals: row.decimals,
    approval: "pending-operator-review", checkedAt: ctx.checkedAt, block: ctx.block,
    chainId: { primary: ctx.chain.primary, secondary: ctx.chain.secondary, expected: INK_CHAIN_ID },
    code: { present: null, sizeBytes: null, codeHash: null, secondaryCodeHash: null },
    onchain: { name: { display: null, encoding: "empty", rawHex: "0x" }, symbol: { display: null, encoding: "empty", rawHex: "0x" }, decimals: null, totalSupply: null, symbolMatch: null, decimalsMatch: null },
    proxy: { kind: "none", implementation: null, implementationCodeHash: null, admin: null, beacon: null, upgradeScan: null },
    privileged: { heuristic: true, probes: {}, scannedCodeOf: null, selectorHits: [], categories: [] },
    identity: [], transferTest: NOT_RUN, findings, residualRisks: risks,
    sources: [explorerTokenUrl(row.address), codexAddressUrl(row.address), primary.label, ...(secondary ? [secondary.label] : [])],
  };

  if (ctx.chain.primary !== null && ctx.chain.primary !== INK_CHAIN_ID) fail("wrong-chain", `primary RPC reports chain ${ctx.chain.primary}, expected ${INK_CHAIN_ID}`);
  if (ctx.chain.secondary !== null && ctx.chain.secondary !== INK_CHAIN_ID) fail("wrong-chain", `secondary RPC reports chain ${ctx.chain.secondary}, expected ${INK_CHAIN_ID}`);

  // --- code ---
  const code = await tryReq<string>(primary, "eth_getCode", [row.address, tag]);
  if (!code.ok) {
    warn("code-unavailable", `eth_getCode failed: ${code.error}`);
  } else {
    const size = (code.value.length - 2) / 2;
    out.code.present = size > 0;
    out.code.sizeBytes = size;
    if (size === 0) fail("no-code", "no contract code at this address on Ink at the checked block");
    else out.code.codeHash = codeHash(code.value);
  }
  if (secondary && out.code.codeHash) {
    const c2 = await tryReq<string>(secondary, "eth_getCode", [row.address, tag]);
    if (c2.ok && c2.value !== "0x") {
      out.code.secondaryCodeHash = codeHash(c2.value);
      if (out.code.secondaryCodeHash !== out.code.codeHash) fail("rpc-disagreement", "primary and secondary RPC return different code for this address at the same block");
    } else if (c2.ok) fail("rpc-disagreement", "secondary RPC reports no code at this address at the same block");
    else warn("secondary-unavailable", `secondary eth_getCode failed: ${c2.error}`);
  }

  if (out.code.present && code.ok) {
    // --- metadata ---
    const [nameHex, symbolHex, decHex, supplyHex] = await Promise.all([call(row.address, SELECTORS.name), call(row.address, SELECTORS.symbol), call(row.address, SELECTORS.decimals), call(row.address, SELECTORS.totalSupply)]);
    const n = decodeStringOrBytes32(nameHex);
    const s = decodeStringOrBytes32(symbolHex);
    out.onchain.name = { display: displaySafe(n.value), encoding: n.encoding, rawHex: n.rawHex };
    out.onchain.symbol = { display: displaySafe(s.value, 32), encoding: s.encoding, rawHex: s.rawHex };
    const dec = decodeUint(decHex);
    out.onchain.decimals = dec !== null && dec <= 255n ? Number(dec) : null;
    out.onchain.totalSupply = decodeUint(supplyHex)?.toString() ?? null;
    if (s.value === null) warn("symbol-unreadable", `symbol() returned no decodable value (${s.encoding})`);
    if (n.value === null) warn("name-unreadable", `name() returned no decodable value (${n.encoding})`);
    if (n.encoding === "bytes32" || s.encoding === "bytes32") info("bytes32-metadata", "name/symbol are bytes32 rather than string");
    if (out.onchain.decimals === null) warn("decimals-unreadable", "decimals() returned no usable value");
    else {
      out.onchain.decimalsMatch = out.onchain.decimals === row.decimals;
      if (!out.onchain.decimalsMatch) fail("decimals-mismatch", `onchain decimals ${out.onchain.decimals} differ from the manifest's ${row.decimals}`);
    }
    if (s.value !== null) {
      out.onchain.symbolMatch = compareSymbol(row.symbol, s.value);
      if (out.onchain.symbolMatch === "mismatch") fail("symbol-mismatch", `onchain symbol "${out.onchain.symbol.display}" does not correspond to the UI label "${row.symbol}"`);
      else if (out.onchain.symbolMatch !== "exact") info("symbol-variant", `onchain symbol "${out.onchain.symbol.display}" is a ${out.onchain.symbolMatch} of the UI label "${row.symbol}"; the UI label stays "${row.symbol}"`);
    }
    if (n.value !== null && foldName(n.value) !== foldName(row.name)) info("name-differs", `onchain name "${out.onchain.name.display}" differs from the design label "${row.name}"`);
    if (out.onchain.totalSupply === null) warn("totalSupply-unreadable", "totalSupply() returned no usable value");

    // --- proxy ---
    const slot = async (s2: string) => {
      const r = await tryReq<string>(primary, "eth_getStorageAt", [row.address, s2, tag]);
      return r.ok ? addressFromWord(r.value) : null;
    };
    const [impl, admin, beacon, zosImpl, zosAdmin] = await Promise.all([slot(EIP1967_IMPLEMENTATION_SLOT), slot(EIP1967_ADMIN_SLOT), slot(EIP1967_BEACON_SLOT), slot(ZOS_IMPLEMENTATION_SLOT), slot(ZOS_ADMIN_SLOT)]);
    const minimal = minimalProxyTarget(code.value);
    if (impl) out.proxy = { ...out.proxy, kind: "eip1967", implementation: impl, admin };
    else if (beacon) {
      out.proxy = { ...out.proxy, kind: "eip1967-beacon", beacon, admin, implementation: addressFromWord(await call(beacon, SELECTORS.implementation)) };
    } else if (zosImpl) out.proxy = { ...out.proxy, kind: "zos-legacy", implementation: zosImpl, admin: zosAdmin };
    else if (minimal) out.proxy = { ...out.proxy, kind: "eip1167-minimal", implementation: minimal };

    let scanCode = code.value;
    out.privileged.scannedCodeOf = row.address;
    if (out.proxy.kind !== "none") {
      if (out.proxy.implementation) {
        const ic = await tryReq<string>(primary, "eth_getCode", [out.proxy.implementation, tag]);
        if (ic.ok && ic.value !== "0x") {
          out.proxy.implementationCodeHash = codeHash(ic.value);
          scanCode = ic.value;
          out.privileged.scannedCodeOf = out.proxy.implementation;
          out.sources.push(`https://explorer.inkonchain.com/address/${out.proxy.implementation}`);
        } else warn("implementation-code-unavailable", "implementation address has no readable code");
      } else warn("implementation-unknown", "proxy detected but the implementation address could not be resolved");
      if (out.proxy.kind !== "eip1167-minimal") {
        risks.push(`Upgradeable proxy (${out.proxy.kind}): whoever controls ${out.proxy.admin ?? out.proxy.beacon ?? "the upgrade authority"} can replace the token logic after this review.`);
        const chunks = Math.max(0, o.upgradeScanChunks ?? 3);
        if (ctx.block !== null && chunks > 0) {
          const events: { block: number; tx: string; implementation: string | null }[] = [];
          let from = ctx.block;
          let note = "";
          for (let i = 0; i < chunks; i++) {
            const to = ctx.block - i * 1000;
            from = Math.max(0, to - 999);
            const logs = await tryReq<{ blockNumber: string; transactionHash: string; topics: string[]; data: string }[]>(primary, "eth_getLogs", [{ address: row.address, topics: [UPGRADED_TOPIC], fromBlock: hex(from), toBlock: hex(to) }]);
            if (!logs.ok) {
              note = `log query failed (${logs.error}); `;
              break;
            }
            for (const l of logs.value) events.push({ block: Number(l.blockNumber), tx: l.transactionHash, implementation: addressFromWord(l.topics[1] ?? l.data) });
          }
          out.proxy.upgradeScan = { fromBlock: from, toBlock: ctx.block, events, note: `${note}Only the last ${ctx.block - from + 1} blocks were scanned (public RPC limits log ranges to 1000 blocks). Full upgrade history must be read on the explorer.` };
          if (events.length) warn("recent-upgrade", `${events.length} Upgraded event(s) in the last ${ctx.block - from + 1} blocks`);
        }
      }
    }

    // --- privileged-power hints (heuristic) ---
    const probe = async (name: keyof typeof SELECTORS, asAddress: boolean) => {
      const r = await call(row.address, SELECTORS[name]);
      if (r === null || r === "0x") return null;
      return asAddress ? (/^0x0{64}$/.test(r) ? "0x0000000000000000000000000000000000000000" : addressFromWord(r)) : r;
    };
    const [owner, getOwner, paused, pauser, blacklister, masterMinter] = await Promise.all([probe("owner", true), probe("getOwner", true), probe("paused", false), probe("pauser", true), probe("blacklister", true), probe("masterMinter", true)]);
    const pausedBool = paused === null ? null : /^0x0{63}1$/.test(paused) ? "true" : /^0x0{64}$/.test(paused) ? "false" : null;
    out.privileged.probes = { "owner()": owner, "getOwner()": getOwner, "paused()": pausedBool, "pauser()": pauser, "blacklister()": blacklister, "masterMinter()": masterMinter };
    out.privileged.selectorHits = scanPrivilegeSelectors(scanCode);
    out.privileged.categories = [...new Set(out.privileged.selectorHits.map((h) => h.category))].sort();
    if (pausedBool === "true") fail("paused", "paused() returns true: transfers are currently paused");
    const live = owner ?? getOwner;
    if (live && !/^0x0{40}$/.test(live)) risks.push(`owner() is ${live}: an owner account exists; its powers depend on the contract (see selector hints).`);
    if (live && /^0x0{40}$/.test(live)) info("owner-zero", "owner() is the zero address (ownership appears renounced)");
    if (pauser) risks.push(`pauser() is ${pauser}: transfers can be paused by that account.`);
    if (blacklister) risks.push(`blacklister() is ${blacklister}: individual addresses (including a reward vault or a winner) can be frozen.`);
    if (masterMinter) risks.push(`masterMinter() is ${masterMinter}: supply can be minted by configured minters.`);
    const cat = out.privileged.categories.filter((c) => !["ownership"].includes(c));
    if (cat.length) risks.push(`Bytecode selector hints (heuristic): ${cat.join(", ")}. Names matched: ${out.privileged.selectorHits.filter((h) => h.category !== "ownership").map((h) => h.signature).join(", ")}.`);
    for (const c of ["fee", "cap", "anti-bot", "trading-switch", "rebase", "blacklist", "seize"]) {
      if (out.privileged.categories.includes(c)) warn(`hint-${c}`, `bytecode contains selector(s) suggesting "${c}" controls (heuristic; confirm in verified source and with the fork transfer test)`);
    }
  }

  // --- identity cross-references ---
  out.identity = identityChecks(row, out.onchain.symbol.display, out.onchain.name.display, out.onchain.decimals, ctx.market, o.references);
  for (const c of out.identity) {
    if (c.kind !== "manual" && !out.sources.includes(c.url)) out.sources.push(c.url);
    if (c.result === "mismatch") fail("identity-mismatch", `${c.source}: ${c.detail}`);
  }
  if (row.group === "major") risks.push("Issuer-controlled asset: redemption, freezing and upgrade policy are set by the issuer and can change.");
  return out;
}

export async function runVerify(o: VerifyOptions): Promise<VerifyReport> {
  const log = o.log ?? (() => {});
  const now = o.now ?? new Date();
  const rows = o.rows ?? SEED_ROWS;
  const http: VerifyReport["httpSources"] = [];

  const chainP = await tryReq<string>(o.primary, "eth_chainId", []);
  const chainS = o.secondary ? await tryReq<string>(o.secondary, "eth_chainId", []) : null;
  const blockR = await tryReq<string>(o.primary, "eth_blockNumber", []);
  // Pin a block a few behind the tip so both endpoints have it.
  const block = blockR.ok ? Math.max(0, Number(blockR.value) - 5) : null;
  const chain = { primary: chainP.ok ? Number(chainP.value) : null, secondary: chainS && chainS.ok ? Number(chainS.value) : null };
  log(`chain ${chain.primary ?? "?"} / ${chain.secondary ?? "?"} at block ${block ?? "?"}`);

  log("loading identity references");
  const market = await loadReferences(o.fetcher, rows, http);
  const checkedAt = now.toISOString();
  const partial = await mapLimit(rows, 3, async (row) => {
    log(`checking ${row.symbol} ${row.address}`);
    return verifyRow(row, o, { block, chain, market, checkedAt });
  });

  // --- fork transfer tests ---
  let forkNote = "not requested";
  let forkRan = false;
  if (o.startFork) {
    if (o.offline) forkNote = "skipped: a fork needs the network and this run is offline";
    else if (block === null || chain.primary !== INK_CHAIN_ID) forkNote = "skipped: the primary RPC could not be confirmed as Ink";
    else {
      let fork: AnvilFork | null = null;
      try {
        log(`starting local anvil fork at block ${block}`);
        fork = await o.startFork(block);
        forkRan = true;
        forkNote = `local anvil fork of Ink at block ${block}; no public network received a transaction`;
        for (const r of partial) {
          if (!r.code.present || r.onchain.decimals === null) continue;
          log(`fork transfer test ${r.uiSymbol}`);
          const pools = market.ds?.get(r.address) ?? [];
          const holders = [...(o.holders?.[r.uiSymbol] ?? []), ...pools.map((p) => p.id).filter((id) => id.length === 42)];
          r.transferTest = await runTransferTest(fork, { symbol: r.uiSymbol, address: r.address, decimals: r.onchain.decimals, holderCandidates: holders });
        }
      } catch (e) {
        forkNote = `fork could not be used: ${(e instanceof Error ? e.message : String(e)).slice(0, 300)}`;
      } finally {
        fork?.stop();
      }
    }
  }

  const finalRows: VerifyRow[] = partial.map((r) => {
    const d = decideStatus(r, o.offline);
    return { ...r, status: d.status, statusReasons: d.reasons };
  });
  const summary: Record<VerifyStatus, number> = { verified: 0, unverified: 0, failed: 0 };
  for (const r of finalRows) summary[r.status]++;

  return {
    kind: "inkspin.tokens-verify",
    version: 1,
    generatedAt: now.toISOString(),
    mode: o.offline ? "offline" : "online",
    fixtures: o.fixtures ?? null,
    chainId: INK_CHAIN_ID,
    seedEdition: SEED_EDITION_ID,
    rpc: { primary: o.primary.label, secondary: o.secondary?.label ?? null },
    block,
    forkTest: { requested: !!o.startFork, ran: forkRan, note: forkNote },
    summary,
    rows: finalRows,
    httpSources: http,
    meaning: [
      '"verified" means only: both RPCs report chain 57073; code exists and both RPCs agree on it; name/symbol/decimals were read and decimals equal the manifest; the proxy implementation (if any) was resolved and hashed; at least one independent market source lists the same identity and no source contradicts it; a canonical reference matched (fetched for USDC/USDT0/WETH/INKU, otherwise an operator-attested --references entry); and exact-delta transfers vault -> fresh -> onward passed on a local fork at this block.',
      '"verified" does NOT mean safe, endorsed, audited, immutable or approved. Privileged-power hints are heuristics. Upgradeable and issuer-controlled tokens can change after this block.',
      '"unverified" means a check could not be completed (offline, source unavailable, fork test not run). "failed" means a check produced contradicting evidence; exclude the token from any real reward configuration.',
      'Every row stays "pending-operator-review". This script never approves. Approval is a separate, human, dated decision and expires (default 24h) in the campaign gate.',
    ],
  };
}

const cell = (s: string | null | undefined) => (s ?? "—").replace(/\|/g, "/").replace(/\n/g, " ");

export function renderVerifyMarkdown(r: VerifyReport): string {
  const L: string[] = [];
  L.push(`# InkSpin token evidence report — ${r.generatedAt.slice(0, 10)}`, "");
  L.push("> Evidence for operator review. **Nothing here is an approval.** Every row is `pending-operator-review`. \"Verified\" does not mean safe.", "");
  if (r.mode === "offline") L.push(`> **OFFLINE RUN** replayed from saved fixtures${r.fixtures ? ` (captured ${r.fixtures.capturedAt})` : ""}. Every row is therefore **unverified**.`, "");
  L.push(`- Generated: ${r.generatedAt}`, `- Chain: Ink (${r.chainId}) · block ${r.block ?? "unknown"} · seed edition \`${r.seedEdition}\``, `- RPC: ${r.rpc.primary} (primary), ${r.rpc.secondary ?? "none"} (secondary)`);
  L.push(`- Fork transfer test: ${r.forkTest.ran ? "ran" : "did not run"} — ${r.forkTest.note}`, `- Result: ${r.summary.verified} verified · ${r.summary.unverified} unverified · ${r.summary.failed} failed`, "");
  L.push("| # | UI label | Address | Code | Onchain symbol | Onchain name | Dec (chain/manifest) | Proxy | Transfer test | Status | Approval |", "| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |");
  for (const x of r.rows) {
    L.push(`| ${x.index + 1} | ${x.uiSymbol} | \`${x.address}\` | ${x.code.present === null ? "unknown" : x.code.present ? `yes (${x.code.sizeBytes} B)` : "NO"} | ${cell(x.onchain.symbol.display)} | ${cell(x.onchain.name.display)} | ${x.onchain.decimals ?? "?"}/${x.expectedDecimals} | ${x.proxy.kind} | ${x.transferTest.result} | **${x.status}** | ${x.approval} |`);
  }
  L.push("");
  L.push("## What the statuses mean", "");
  for (const m of r.meaning) L.push(`- ${m}`);
  L.push("");
  for (const x of r.rows) {
    L.push(`## ${x.index + 1}. ${x.uiSymbol} — ${x.status}`, "");
    L.push(`- Address: \`${x.address}\` · [explorer](${explorerTokenUrl(x.address)}) · [codex](${codexAddressUrl(x.address)})`);
    L.push(`- Checked: ${x.checkedAt} at block ${x.block ?? "unknown"} · chain id primary ${x.chainId.primary ?? "?"} / secondary ${x.chainId.secondary ?? "?"}`);
    L.push(`- Code hash: \`${x.code.codeHash ?? "n/a"}\` (secondary: ${x.code.secondaryCodeHash === null ? "not cross-checked" : x.code.secondaryCodeHash === x.code.codeHash ? "agrees" : "DIFFERS"})`);
    L.push(`- Onchain: symbol "${cell(x.onchain.symbol.display)}" (${x.onchain.symbol.encoding}, vs UI label: ${x.onchain.symbolMatch ?? "n/a"}) · name "${cell(x.onchain.name.display)}" · decimals ${x.onchain.decimals ?? "?"} · totalSupply ${x.onchain.totalSupply ?? "?"}`);
    if (x.proxy.kind !== "none") {
      L.push(`- Proxy: ${x.proxy.kind} · implementation \`${x.proxy.implementation ?? "unknown"}\` · impl code hash \`${x.proxy.implementationCodeHash ?? "n/a"}\` · admin \`${x.proxy.admin ?? "n/a"}\`${x.proxy.beacon ? ` · beacon \`${x.proxy.beacon}\`` : ""}`);
      if (x.proxy.upgradeScan) L.push(`  - Upgrade scan: ${x.proxy.upgradeScan.events.length} event(s) in blocks ${x.proxy.upgradeScan.fromBlock}–${x.proxy.upgradeScan.toBlock}. ${x.proxy.upgradeScan.note}`);
    }
    const probes = Object.entries(x.privileged.probes).filter(([, v]) => v !== null).map(([k, v]) => `${k}=${v}`);
    L.push(`- Privileged-power hints (heuristic): probes ${probes.join(", ") || "none answered"}; selector categories ${x.privileged.categories.join(", ") || "none"}`);
    L.push(`- Transfer test: **${x.transferTest.result}**${x.transferTest.fundingMethod ? ` · funded via ${x.transferTest.fundingMethod}` : ""}${x.transferTest.amounts ? ` · amounts ${x.transferTest.amounts.first} then ${x.transferTest.amounts.second} (base units)` : ""} — ${x.transferTest.note}`);
    L.push("- Identity:");
    for (const c of x.identity) L.push(`  - [${c.result}] ${c.source} (${c.kind}) — ${cell(c.detail)} — ${c.url.length > 120 ? c.url.slice(0, 117) + "…" : c.url}`);
    const all = [...x.findings, ...x.transferTest.findings];
    if (all.length) {
      L.push("- Findings:");
      for (const f of all) L.push(`  - ${f.severity.toUpperCase()} \`${f.code}\`: ${cell(f.message)}`);
    }
    if (x.statusReasons.length) {
      L.push(`- Why ${x.status}:`);
      for (const s of x.statusReasons) L.push(`  - ${cell(s)}`);
    }
    if (x.residualRisks.length) {
      L.push("- Residual risks for the approver:");
      for (const s of x.residualRisks) L.push(`  - ${cell(s)}`);
    }
    L.push(`- Approval: \`${x.approval}\``, "");
  }
  L.push("## Reference sources read", "");
  for (const h of r.httpSources) L.push(`- ${h.ok ? "ok" : "FAILED"} (${h.origin ?? "n/a"}, ${h.fetchedAt ?? "n/a"}) ${h.url.length > 140 ? h.url.slice(0, 137) + "…" : h.url}${h.error ? ` — ${cell(h.error)}` : ""}`);
  L.push("");
  return L.join("\n");
}
