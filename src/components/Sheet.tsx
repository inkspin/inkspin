"use client";

import { Dialog } from "radix-ui";
import type { ReactNode } from "react";

/** Accessible dialog: a bottom sheet on phones, a centred card on larger screens. */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  wide = false,
  hideTitle = false,
  testId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
  hideTitle?: boolean;
  testId?: string;
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          onInteractOutside={(e) => {
            // The local test wallet prompt lives outside the dialog; answering it must not close the dialog.
            if ((e.target as Element | null)?.closest?.("[data-keep-dialog]")) e.preventDefault();
          }}
          className={`sheet ${wide ? "sheet-wide" : ""}`} data-testid={testId} aria-describedby={description ? undefined : undefined}>
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className={hideTitle ? "sr-only-live" : "font-display text-xl font-bold"}>{title}</Dialog.Title>
            <Dialog.Close className="btn btn-ghost btn-sm -mr-2 -mt-1 ml-auto !min-h-11 !min-w-11 !px-0" aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                <path d="M3 3l12 12M15 3L3 15" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </Dialog.Close>
          </div>
          {description ? <Dialog.Description className="mt-1 text-sm text-ink-soft">{description}</Dialog.Description> : <Dialog.Description className="sr-only-live">{title}</Dialog.Description>}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
