import type { ReactNode } from "react";

export function PageShell({ eyebrow, title, intro, children, aside }: { eyebrow?: string; title: string; intro?: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pb-10 pt-6 sm:px-5 md:pt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 className="mt-1 text-3xl font-extrabold md:text-5xl">{title}</h1>
        </div>
        {aside}
      </div>
      {intro && <div className="mt-3 max-w-2xl text-ink-soft">{intro}</div>}
      <div className="mt-6">{children}</div>
    </div>
  );
}

export function Draft() {
  return (
    <p className="mb-6 rounded-xl border-[1.5px] border-persimmon bg-card p-3 text-sm">
      <strong>Draft.</strong> This page is a working draft written for the software and has not been reviewed by a lawyer. It must be reviewed and completed before any real-value campaign.
    </p>
  );
}
