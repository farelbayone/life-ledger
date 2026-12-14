"use client";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";

type Tone = "success" | "error" | "info";
interface Action { label: string; run: () => void }
interface Item { id: number; text: string; tone: Tone; action?: Action }
interface Ctx { push: (text: string, opt?: { tone?: Tone; action?: Action; ms?: number }) => void }

const ToastCtx = createContext<Ctx>({ push: () => undefined });
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const seq = useRef(0);
  const drop = useCallback((id: number) => setItems((l) => l.filter((x) => x.id !== id)), []);
  const push = useCallback<Ctx["push"]>((text, opt) => {
    const id = ++seq.current;
    setItems((l) => [...l.slice(-2), { id, text, tone: opt?.tone ?? "success", action: opt?.action }]);
    setTimeout(() => drop(id), opt?.ms ?? (opt?.action ? 6000 : 3500));
  }, [drop]);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className="toast" data-tone={t.tone}>
            <span>{t.text}</span>
            {t.action && <button onClick={() => { t.action?.run(); drop(t.id); }}>{t.action.label}</button>}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
