"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconMore } from "@/components/icons";

export interface MenuItem { label: string; icon?: ReactNode; onClick: () => void; danger?: boolean; separatorBefore?: boolean }
interface Pos { right: number; top?: number; bottom?: number }

/** Menu ⋯ ringkas untuk aksi per baris (ubah, hapus, dll). Dirender di portal agar tidak terpotong kontainer. */
export function RowMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<Pos | null>(null);
  const open = pos !== null;

  useEffect(() => {
    if (!open) return;
    const close = () => setPos(null);
    const down = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !btn.current?.contains(t)) close();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { close(); btn.current?.focus(); return; }
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const els = [...(pop.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
      const i = els.indexOf(document.activeElement as HTMLElement);
      els[(i + (e.key === "ArrowDown" ? 1 : -1) + els.length) % els.length]?.focus();
    };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    pop.current?.querySelector<HTMLElement>("[role=menuitem]")?.focus();
    return () => {
      document.removeEventListener("mousedown", down);
      document.removeEventListener("keydown", key);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  const toggle = () => {
    if (open) { setPos(null); return; }
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    const need = items.length * 38 + 16;
    const right = Math.max(8, window.innerWidth - r.right);
    setPos(r.bottom + need + 8 > window.innerHeight ? { right, bottom: window.innerHeight - r.top + 6 } : { right, top: r.bottom + 6 });
  };

  return (
    <>
      <button ref={btn} type="button" className="row-menu-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={toggle}><IconMore /></button>
      {open && createPortal(
        <div ref={pop} role="menu" aria-label={label} className="menu-pop" style={pos}>
          {items.map((it) => (
            <div key={it.label}>
              {it.separatorBefore && <div className="menu-sep" role="separator" />}
              <button type="button" role="menuitem" className="menu-item" data-danger={it.danger ? "true" : undefined} onClick={() => { setPos(null); it.onClick(); }}>
                {it.icon}{it.label}
              </button>
            </div>
          ))}
        </div>, document.body)}
    </>
  );
}
