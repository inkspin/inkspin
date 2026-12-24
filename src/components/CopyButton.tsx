"use client";

import { useState } from "react";

export function CopyButton({ value, label = "Copy", className = "btn btn-sm" }: { value: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "ok" | "fail">("idle");
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        const { copyText } = await import("@/lib/export");
        setState((await copyText(value)) ? "ok" : "fail");
        setTimeout(() => setState("idle"), 1800);
      }}
      aria-live="polite"
    >
      {state === "ok" ? "Copied" : state === "fail" ? "Copy failed" : label}
    </button>
  );
}
