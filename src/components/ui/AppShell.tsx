"use client";
import { useSyncExternalStore, type ReactNode } from "react";
import { Nav } from "./Nav";
import { AccentSync } from "./AccentSync";

const noop = () => () => {};

/**
 * Signed-in screens hold private data that loads in the browser, and depend on today's date,
 * so they render only on the client. The prerendered shell is the navigation and a loading line.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const client = useSyncExternalStore(noop, () => true, () => false);
  return (
    <>
      <Nav />
      {client && <AccentSync />}
      <main className="flex-1 w-full">{client ? children : <p className="p-10 muted">Loading…</p>}</main>
    </>
  );
}
