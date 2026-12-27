"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArtCanvas } from "@/components/art/ArtCanvas";
import { DEMO } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";

export default function Login() {
  const [next, setNext] = useState("/board");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // The page is prerendered, so the address is read once it is in the browser
    const p = new URLSearchParams(window.location.search);
    const n = p.get("next");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (n?.startsWith("/") && !n.startsWith("//")) setNext(n);
    if (p.get("error")) setError("Google sign-in did not finish. Try again.");
  }, []);

  const google = async () => {
    setBusy(true);
    setError("");
    const { error } = await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setBusy(false);
      setError(`Google sign-in could not start: ${error.message}`);
    }
  };

  return (
    <main className="flex-1 grid place-items-center px-4 py-12">
      <div className="w-full max-w-[400px] grid gap-6 text-center">
        <div className="mx-auto w-[220px]">
          <ArtCanvas mode="dots" />
        </div>
        <div className="grid gap-2">
          <h1 className="t-h1">Sign in to your board</h1>
          <p className="muted">Your board, habits and journal are private to you.</p>
        </div>
        {DEMO ? (
          <div className="grid gap-3">
            <Link href={next} className="btn btn-primary">
              Try it in this browser
            </Link>
            <p className="t-small muted">
              Google sign-in turns on once Supabase is set up. Until then, everything is saved in this browser only.
            </p>
          </div>
        ) : (
          <button type="button" className="btn btn-primary" onClick={google} disabled={busy}>
            <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
              <path fill="#0A0A0C" d="M44.5 20H24v8.5h11.8C34.7 33.9 30.1 37 24 37c-7.2 0-13-5.8-13-13s5.8-13 13-13c3.1 0 5.9 1.1 8.1 2.9l6.4-6.4C34.6 4.1 29.6 2 24 2 11.8 2 2 11.8 2 24s9.8 22 22 22c11 0 21-8 21-22 0-1.3-.2-2.7-.5-4z" />
            </svg>
            {busy ? "Opening Google…" : "Continue with Google"}
          </button>
        )}
        {error && (
          <p role="alert" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        )}
        <Link href="/" className="t-small muted underline underline-offset-4">
          Back to the home page
        </Link>
      </div>
    </main>
  );
}
