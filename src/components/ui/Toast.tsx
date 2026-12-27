"use client";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

type Kind = "info" | "error";
const Ctx = createContext<(msg: string, kind?: Kind) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState<{ text: string; kind: Kind } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((text: string, kind: Kind = "info") => {
    setMsg({ text, kind });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), kind === "error" ? 7000 : 2200);
  }, []);
  return (
    <Ctx.Provider value={say}>
      {children}
      <div role="status" aria-live="polite" className="toast-wrap">
        {msg && (
          <div className={`toast ${msg.kind === "error" ? "toast-error" : ""}`}>
            {msg.text}
            <button type="button" className="toast-x" aria-label="Dismiss" onClick={() => setMsg(null)}>
              ×
            </button>
          </div>
        )}
      </div>
    </Ctx.Provider>
  );
}
