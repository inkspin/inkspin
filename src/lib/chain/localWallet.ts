import { createWalletClient, type EIP1193Provider, type Hex, http, numberToHex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { anvil } from "viem/chains";
import { ANVIL_KEYS, LOCAL_CHAIN_ID, LOCAL_ROLES } from "./local-keys";

/**
 * A built-in test wallet for LOCAL CHAIN MODE ONLY, so the full wallet flow can be played
 * and tested without a browser extension. It is an EIP-1193 provider announced through
 * EIP-6963, so the app talks to it exactly as it talks to a real injected wallet.
 * It signs only for chain 31337 with Anvil's public test keys and asks before every send.
 */

export interface LocalWalletRequest {
  id: number;
  summary: string;
  to?: string;
  resolve: (approved: boolean) => void;
}

type Listener = (...args: unknown[]) => void;

const STORE_KEY = "inkspin:local-test-wallet";

class RpcError extends Error {
  constructor(
    public code: number,
    message: string,
  ) {
    super(message);
    this.name = "ProviderRpcError";
  }
}

export class LocalTestWallet {
  private accountIndex: number = LOCAL_ROLES.players[0];
  /** The chain the wallet believes it is on. Can be set wrong on purpose to test recovery. */
  private walletChainId = LOCAL_CHAIN_ID;
  private connected = false;
  private events = new Map<string, Set<Listener>>();
  private promptListeners = new Set<() => void>();
  private nextId = 1;
  pending: LocalWalletRequest | null = null;

  constructor(private rpcUrl: string) {
    // Like a real wallet, remember the site's connection for this browser tab.
    try {
      const saved = JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "null");
      if (saved && (LOCAL_ROLES.players as readonly number[]).includes(saved.index)) {
        this.accountIndex = saved.index;
        this.connected = Boolean(saved.connected);
      }
    } catch {}
  }

  private save() {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify({ index: this.accountIndex, connected: this.connected }));
    } catch {}
  }

  get address() {
    return privateKeyToAccount(ANVIL_KEYS[this.accountIndex]).address;
  }
  get index() {
    return this.accountIndex;
  }
  get chainId() {
    return this.walletChainId;
  }

  on = (event: string, l: Listener) => {
    if (!this.events.has(event)) this.events.set(event, new Set());
    this.events.get(event)!.add(l);
  };
  removeListener = (event: string, l: Listener) => {
    this.events.get(event)?.delete(l);
  };
  private emit(event: string, ...args: unknown[]) {
    this.events.get(event)?.forEach((l) => l(...args));
  }

  subscribePrompt = (l: () => void) => {
    this.promptListeners.add(l);
    return () => {
      this.promptListeners.delete(l);
    };
  };
  getPending = () => this.pending;

  private ask(summary: string, to?: string): Promise<boolean> {
    return new Promise((resolve) => {
      this.pending = {
        id: this.nextId++,
        summary,
        to,
        resolve: (ok) => {
          this.pending = null;
          this.promptListeners.forEach((l) => l());
          resolve(ok);
        },
      };
      this.promptListeners.forEach((l) => l());
    });
  }

  selectAccount(index: number) {
    if (!(LOCAL_ROLES.players as readonly number[]).includes(index)) return;
    this.accountIndex = index;
    this.save();
    if (this.connected) this.emit("accountsChanged", [this.address]);
  }

  /** Test aid: pretend the wallet is on another network. */
  setWalletChain(id: number) {
    this.walletChainId = id;
    this.emit("chainChanged", numberToHex(id));
  }

  private async rpc(method: string, params: unknown): Promise<unknown> {
    const res = await fetch(this.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method, params: params ?? [] }) });
    const json = await res.json();
    if (json.error) throw new RpcError(json.error.code ?? -32000, json.error.message ?? "RPC error");
    return json.result;
  }

  request = async ({ method, params }: { method: string; params?: unknown }): Promise<unknown> => {
    const p = (params ?? []) as unknown[];
    switch (method) {
      case "eth_requestAccounts":
        this.connected = true;
        this.save();
        return [this.address];
      case "eth_accounts":
        return this.connected ? [this.address] : [];
      case "eth_chainId":
        return numberToHex(this.walletChainId);
      case "net_version":
        return String(this.walletChainId);
      case "wallet_switchEthereumChain": {
        const id = Number((p[0] as { chainId: string }).chainId);
        if (id !== LOCAL_CHAIN_ID) throw new RpcError(4902, "The local test wallet only supports chain 31337.");
        this.walletChainId = id;
        this.emit("chainChanged", numberToHex(id));
        return null;
      }
      case "wallet_revokePermissions":
        this.connected = false;
        this.save();
        this.emit("accountsChanged", []);
        return null;
      case "wallet_requestPermissions":
      case "wallet_getPermissions":
        return [{ parentCapability: "eth_accounts" }];
      case "eth_sendTransaction": {
        const tx = p[0] as { to?: Hex; data?: Hex; value?: Hex; gas?: Hex };
        if (this.walletChainId !== LOCAL_CHAIN_ID) throw new RpcError(4901, "The local test wallet is on the wrong network.");
        // Local keys are scoped to 31337: confirm the RPC before signing anything.
        const rpcChain = Number(await this.rpc("eth_chainId", []));
        if (rpcChain !== LOCAL_CHAIN_ID) throw new RpcError(4901, `RPC is chain ${rpcChain}; local keys only sign for 31337.`);
        const ok = await this.ask(`Send a transaction from test account #${this.accountIndex}`, tx.to);
        if (!ok) throw new RpcError(4001, "User rejected the request.");
        const client = createWalletClient({ chain: anvil, transport: http(this.rpcUrl), account: privateKeyToAccount(ANVIL_KEYS[this.accountIndex]) });
        return client.sendTransaction({ to: tx.to, data: tx.data, value: tx.value ? BigInt(tx.value) : undefined, gas: tx.gas ? BigInt(tx.gas) : undefined });
      }
      case "personal_sign":
      case "eth_signTypedData_v4":
      case "eth_sign":
        throw new RpcError(4200, "The local test wallet does not sign messages. InkSpin never asks players to.");
      default:
        return this.rpc(method, params);
    }
  };
}

let instance: LocalTestWallet | null = null;

const ICON =
  "data:image/svg+xml," +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#69F1CA"/><path d="M14 30a18 18 0 0 1 36 0zM14 34a18 18 0 0 0 36 0z" fill="#1A1033"/></svg>');

export const LOCAL_WALLET_RDNS = "app.inkspin.localtestwallet";

/** Create and announce the wallet (EIP-6963). Refuses outside a browser or for a non-local RPC. */
export function installLocalTestWallet(rpcUrl: string): LocalTestWallet {
  if (instance) return instance;
  const host = new URL(rpcUrl).hostname;
  if (host !== "127.0.0.1" && host !== "localhost") throw new Error("The local test wallet only talks to a local RPC.");
  instance = new LocalTestWallet(rpcUrl);
  const detail = Object.freeze({
    info: Object.freeze({ uuid: "5f1c6f0e-1a10-4c33-9a69-f1ca00031337", name: "InkSpin Local Test Wallet", icon: ICON, rdns: LOCAL_WALLET_RDNS }),
    provider: instance as unknown as EIP1193Provider,
  });
  const announce = () => window.dispatchEvent(new CustomEvent("eip6963:announceProvider", { detail }));
  window.addEventListener("eip6963:requestProvider", announce);
  announce();
  return instance;
}

export function getLocalTestWallet(): LocalTestWallet | null {
  return instance;
}
