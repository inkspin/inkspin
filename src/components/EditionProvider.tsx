"use client";

import dynamic from "next/dynamic";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DemoEngine } from "@/adapters/demo/engine";
import { LoadingEngine } from "@/adapters/loading";
import type { Engine, EngineSnapshot } from "@/adapters/types";
import type { Mode } from "@/domain/types";
import { env } from "@/lib/env";

interface EditionContext {
  mode: Mode;
  /** Modes that can be switched to in this build. */
  modes: Mode[];
  setMode: (m: Mode) => void;
  engine: Engine;
  snapshot: EngineSnapshot;
  /** Set while a chain engine is being loaded. */
  switching: boolean;
}

const LocalWalletPrompt = dynamic(() => import("./WalletPanel").then((m) => m.LocalWalletPrompt), { ssr: false });

const Ctx = createContext<EditionContext | null>(null);
const MODE_KEY = "inkspin:mode";

let demoEngine: DemoEngine | null = null;
function getDemoEngine(): DemoEngine {
  if (!demoEngine) demoEngine = new DemoEngine();
  return demoEngine;
}

export function availableModes(): Mode[] {
  const modes: Mode[] = env.hidePlayMoney ? [] : ["demo"];
  if (env.enableLocalChain) modes.push("local");
  if (env.enableSepolia) modes.push("sepolia");
  modes.push("ink");
  return modes;
}

export function EditionProvider({ children }: { children: ReactNode }) {
  const modes = useMemo(() => availableModes(), []);
  const [engine, setEngine] = useState<Engine>(() => (modes.includes("demo") && env.defaultMode === "demo" ? getDemoEngine() : new LoadingEngine(modes.includes(env.defaultMode) ? env.defaultMode : modes[0])));
  const [switching, setSwitching] = useState(false);

  const setMode = useCallback(
    (m: Mode) => {
      if (!modes.includes(m)) return;
      try {
        localStorage.setItem(MODE_KEY, m);
      } catch {}
      if (m === "demo") {
        setEngine(getDemoEngine());
        return;
      }
      setSwitching(true);
      // Wallet and chain code is only ever loaded when a chain mode is chosen.
      import("@/adapters/chain/engine")
        .then(({ getChainEngine }) => setEngine(getChainEngine(m)))
        .finally(() => setSwitching(false));
    },
    [modes],
  );

  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(MODE_KEY);
    } catch {}
    const first = saved && modes.includes(saved as Mode) ? (saved as Mode) : modes.includes(env.defaultMode) ? env.defaultMode : modes[0];
    if (first !== "demo") setMode(first);
  }, [modes, setMode]);

  useEffect(() => {
    engine.start();
    return () => engine.dispose();
  }, [engine]);

  const snapshot = useSyncExternalStore(engine.subscribe, engine.getSnapshot, engine.getSnapshot);

  const value = useMemo<EditionContext>(
    () => ({ mode: engine.mode, modes, setMode, engine, snapshot, switching }),
    [engine, modes, setMode, snapshot, switching],
  );
  return (
    <Ctx.Provider value={value}>
      {children}
      {engine.mode === "local" && <LocalWalletPrompt />}
    </Ctx.Provider>
  );
}

export function useEdition(): EditionContext {
  const v = useContext(Ctx);
  if (!v) throw new Error("useEdition must be used inside EditionProvider");
  return v;
}
