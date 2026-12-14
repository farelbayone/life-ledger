"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ToastProvider } from "@/components/toast";
import { Bell, CommandPalette, PwaBoot, QuickAdd } from "@/components/tools";
import { IconActivity, IconChevron, IconDashboard, IconDim, IconMoon, IconSettings, IconSpark, IconSun, IconTasks, IconTrend, IconWallet } from "@/components/icons";

const MAIN = [
  { href: "/dashboard", label: "Ringkasan", Icon: IconDashboard },
  { href: "/finance", label: "Keuangan", Icon: IconWallet },
  { href: "/tasks", label: "Tugas", Icon: IconTasks },
  { href: "/activity", label: "Aktivitas", Icon: IconActivity },
  { href: "/insights", label: "Insight", Icon: IconTrend },
];
const SETTINGS = { href: "/settings", label: "Pengaturan", Icon: IconSettings };
const ALL = [...MAIN, SETTINGS];
const THEMES = [
  { key: "light", label: "Terang", Icon: IconSun },
  { key: "dim", label: "Dim", Icon: IconDim },
  { key: "dark", label: "Gelap", Icon: IconMoon },
] as const;

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [theme, setTheme] = useState<string>("light");
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme ?? "light");
    try { setCollapsed(localStorage.getItem("sidebar") === "collapsed"); } catch { /* storage unavailable */ }
  }, []);
  const pick = (t: string) => {
    setTheme(t); document.documentElement.dataset.theme = t;
    try { localStorage.setItem("theme", t); } catch { /* ignore */ }
  };
  const toggle = () => {
    const next = !collapsed; setCollapsed(next);
    try { localStorage.setItem("sidebar", next ? "collapsed" : "open"); } catch { /* ignore */ }
  };
  const active = (href: string) => path === href || path.startsWith(`${href}/`);
  const current = ALL.find((i) => active(i.href));
  const cycle = () => pick(THEMES[(THEMES.findIndex((t) => t.key === theme) + 1) % THEMES.length].key);
  const CurrentTheme = (THEMES.find((t) => t.key === theme) ?? THEMES[0]).Icon;

  const NavItem = ({ href, label, Icon }: (typeof ALL)[number]) => (
    <Link href={href} aria-current={active(href) ? "page" : undefined} title={collapsed ? label : undefined} className={`nav-link ${active(href) ? "nav-link-active" : ""}`}>
      <span className="nav-glyph"><Icon /></span>
      {!collapsed && <span className="nav-label">{label}</span>}
    </Link>
  );

  return (
    <ToastProvider>
    <div className="app-shell min-h-screen md:flex">
      <aside className={`sidebar hidden shrink-0 md:block ${collapsed ? "sidebar-collapsed" : ""}`}>
        <button onClick={toggle} aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"} className="sidebar-toggle"><IconChevron flip={collapsed} /></button>
        <div className="sidebar-scroll">
          <Link href="/dashboard" className="sidebar-brand" aria-label="LifeLedger">
            <span className="brand-mark">L</span>
            {!collapsed && <span className="brand-name">LifeLedger</span>}
          </Link>

          <nav className="sidebar-nav" aria-label="Menu utama">
            {!collapsed && <p className="nav-caption">Menu</p>}
            {MAIN.map((i) => <NavItem key={i.href} {...i} />)}
          </nav>

          <div className="sidebar-bottom">
            {!collapsed && (
              <div className="sidebar-tip">
                <span className="tip-icon"><IconSpark /></span>
                <p className="tip-title">Satu langkah lebih baik.</p>
                <p className="tip-copy">Kelola hari ini, bangun masa depanmu.</p>
              </div>
            )}
            <NavItem {...SETTINGS} />
            {collapsed ? (
              <button onClick={cycle} className="theme-cycle" aria-label={`Tema: ${theme}. Klik untuk ganti`} title="Ganti tema"><CurrentTheme /></button>
            ) : (
              <div className="theme-switch" role="group" aria-label="Tema tampilan">
                {THEMES.map(({ key, label, Icon }) => (
                  <button key={key} onClick={() => pick(key)} aria-pressed={theme === key} title={label} className={theme === key ? "theme-active" : ""}><Icon /><span>{label}</span></button>
                ))}
              </div>
            )}
            <div className="sidebar-profile">
              <div className="profile-avatar">F</div>
              {!collapsed && <div className="min-w-0"><div className="profile-name">Ruang pribadimu</div><div className="profile-subtitle">LifeLedger account</div></div>}
            </div>
          </div>
        </div>
      </aside>

      <main className="main-area min-w-0 flex-1">
        <header className="topbar">
          <div className="topbar-context"><span className="topbar-crumb">LifeLedger</span><span className="topbar-sep">/</span><span className="topbar-page">{current?.label ?? "LifeLedger"}</span></div>
          <div className="topbar-actions"><CommandPalette /><Bell /></div>
        </header>
        <div className="page-content"><PwaBoot />{children}</div>
      </main>
      <QuickAdd />
      <nav className="mobile-nav md:hidden" aria-label="Menu utama">
        {ALL.map(({ href, label, Icon }) => <Link key={href} href={href} aria-current={active(href) ? "page" : undefined} className={active(href) ? "mobile-nav-active" : ""}><span className="mobile-nav-icon"><Icon /></span><small>{label}</small></Link>)}
      </nav>
    </div>
    </ToastProvider>
  );
}
