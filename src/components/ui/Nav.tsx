"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { DEMO } from "@/lib/config";
import { createClient } from "@/lib/supabase/client";

const LINKS = [
  ["/board", "Board"],
  ["/habits", "Habits"],
  ["/settings", "Settings"],
] as const;

export function Nav() {
  const path = usePathname();
  const router = useRouter();
  const signOut = async () => {
    if (!DEMO) await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  };
  return (
    <header className="nav">
      <Link href="/" className="brand">
        <i aria-hidden /> Side quest
      </Link>
      <nav aria-label="Main" className="flex gap-1">
        {LINKS.map(([href, label]) => (
          <Link key={href} href={href} className="navlink" aria-current={path.startsWith(href) ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>
      {DEMO ? (
        <span className="t-small muted hidden sm:inline" title="Supabase is not set up, so everything saves in this browser">
          Demo
        </span>
      ) : (
        <button type="button" className="btn btn-quiet btn-sm" onClick={signOut}>
          Sign out
        </button>
      )}
    </header>
  );
}
