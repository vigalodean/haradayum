"use client";
import { Dialog as D } from "radix-ui";
import type { ReactNode } from "react";

export function Dialog({
  open, onOpenChange, title, description, children, wide,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="overlay" />
        <D.Content className="dialog" style={wide ? { width: "min(1200px, calc(100% - 24px))" } : undefined}>
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <D.Title className="t-h2">{title}</D.Title>
              {description ? <D.Description className="muted mt-1">{description}</D.Description> : <D.Description className="sr-only">{title}</D.Description>}
            </div>
            <D.Close className="btn btn-quiet btn-sm" aria-label="Close">
              Close
            </D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
