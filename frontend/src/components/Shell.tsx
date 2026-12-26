"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { api, useApi } from "@/lib/api";
import { docPath, type DocType } from "@/lib/docs";
import { money } from "@/lib/format";
import { MODULES } from "@/lib/nav";
import { SessionContext, type Session } from "./session";
import { Toaster } from "./ui";

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);

const NEW_KEYS: Record<string, [string, string]> = {
  i: ["/sales/invoice/new", "New invoice"], q: ["/sales/quotation/new", "New quotation"], o: ["/sales/sales_order/new", "New sales order"],
  p: ["/purchases/purchase_order/new", "New purchase order"], t: ["/items/new", "New item"],
};

function CommandBar({ onClose, can }: { onClose: () => void; can: (p: string) => boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const { data } = useApi<any>(q.trim().length >= 2 ? `search?q=${encodeURIComponent(q.trim())}` : null, { keepPreviousData: true });
  const term = q.toLowerCase();
  const pages = [
    ...Object.values(NEW_KEYS).map(([href, text]) => ({ href, text, hint: "Create" })),
    ...MODULES.flatMap((m) => m.links.filter((l) => !l.perm || can(l.perm)).map((l) => ({ href: l.href, text: l.text, hint: m.text }))),
  ].filter((p) => !term || `${p.hint} ${p.text}`.toLowerCase().includes(term)).slice(0, term ? 6 : 10);
  const found = term.length >= 2 && data ? [
    ...data.items.map((i: any) => ({ href: `/items/${i.id}`, text: i.name, hint: i.sku })),
    ...data.parties.map((p: any) => ({ href: `/${p.type === "customer" ? "sales/customers" : "purchases/suppliers"}/${p.id}`, text: p.name, hint: p.type })),
    ...data.documents.map((d: any) => ({ href: docPath(d.type as DocType, d.id), text: d.number, hint: d.total === undefined ? "" : money(d.total) })),
  ] : [];
  const all = [...found, ...pages];
  const go = (href: string) => { onClose(); router.push(href); };
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal command" role="dialog" aria-label="Command bar">
        <input autoFocus placeholder="Search items, bills, people or jump to a page" value={q}
          onChange={(e) => { setQ(e.target.value); setAt(0); }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setAt(Math.min(at + 1, all.length - 1)); }
            if (e.key === "ArrowUp") { e.preventDefault(); setAt(Math.max(at - 1, 0)); }
            if (e.key === "Enter" && all[at]) go(all[at].href);
            if (e.key === "Escape") onClose();
          }} />
        <ul>
          {all.map((r, i) => <li key={r.href + i}><button className={i === at ? "on" : undefined} onClick={() => go(r.href)}><span>{r.text}</span><small>{r.hint}</small></button></li>)}
          {!all.length && <li className="empty">No matches.</li>}
        </ul>
      </div>
    </div>
  );
}

export default function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { data: session, error, mutate } = useApi<Session>("auth/me", { revalidateOnFocus: false });
  const [command, setCommand] = useState(false);
  const [menu, setMenu] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => { if (error?.status === 401) router.replace("/login"); }, [error, router]);
  useEffect(() => setMenu(false), [path]);
  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    let chord = 0;
    let prefix = "";
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setCommand(true); return; }
      const t = e.target as HTMLElement;
      if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
      const k = e.key.toLowerCase();
      if (e.key === "?") return router.push("/settings/shortcuts");
      if (Date.now() - chord < 1200) {
        const dest = prefix === "g" ? MODULES.find((m) => m.key === k)?.href : NEW_KEYS[k]?.[0];
        chord = 0;
        if (dest) router.push(dest);
      } else if (k === "g" || k === "n") { chord = Date.now(); prefix = k; }
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("online", sync); window.removeEventListener("offline", sync); };
  }, [router]);

  if (!session) return <div className="splash">{error && error.status !== 401 ? <><p>{error.message}</p><button onClick={() => mutate()}>Try again</button></> : "Opening your godown…"}</div>;

  const can = (p: string) => session.permissions.includes(p);
  const modules = MODULES.filter((m) => !m.perm || can(m.perm));
  const match = (href: string) => path === href || path.startsWith(href + "/");
  const current = modules.find((m) => m.links.some((l) => match(l.href))) ?? modules[0];
  const links = current.links.filter((l) => !l.perm || can(l.perm));
  const active = links.filter((l) => match(l.href)).sort((a, b) => b.href.length - a.href.length)[0];
  const need: Record<string, string> = { i: "sales.edit", q: "sales.edit", o: "sales.edit", p: "purchases.edit", t: "items.edit" };
  const creatable = Object.entries(NEW_KEYS).filter(([k]) => can(need[k])).map(([, v]) => v);
  const logout = async () => { await api("auth/logout", "POST").catch(() => {}); window.location.href = "/login"; };

  return (
    <SessionContext.Provider value={session}>
      <div className="shell">
        <aside className={menu ? "side open" : "side"}>
          <Link href="/home" className="brand"><b>G</b> Godown</Link>
          <nav aria-label="Modules">
            {modules.map((m) => (
              <Fragment key={m.text}>
                <Link href={m.href} className={m === current ? "on" : undefined}><Icon d={m.icon} />{m.text}</Link>
                {m === current && links.length > 1 && (
                  <div className="subnav">
                    {links.map((l) => <Link key={l.href} href={l.href} className={l === active ? "on" : undefined}>{l.text}</Link>)}
                  </div>
                )}
              </Fragment>
            ))}
          </nav>
          <Link href="/m" className="phone-link">Phone mode</Link>
          <button className="ghost" onClick={logout}>Sign out</button>
        </aside>
        <div className="main">
          <header className="top">
            <button className="burger" aria-label="Menu" onClick={() => setMenu(!menu)}>☰</button>
            <button className="find" onClick={() => setCommand(true)}>Search items, bills, people <kbd>Ctrl K</kbd></button>
            {creatable.length > 0 && (
              <details className="quick" key={path}>
                <summary className="button primary" aria-label="Create new">+ New</summary>
                <div>{creatable.map(([href, text]) => <Link key={href} href={href}>{text}</Link>)}</div>
              </details>
            )}
            <span className="company">{session.company.name}</span>
            <span className="who" title={session.user.email}>{session.user.name}<small>{session.user.role}</small></span>
          </header>
          {offline && <div className="offline">You are offline. You can look around, but nothing will save until the connection returns.</div>}
          <main>{children}</main>
        </div>
        <nav className="bottom" aria-label="Quick actions">
          <Link href="/m" className={match("/m") ? "on" : undefined}><Icon d={modules[0].icon} />Home</Link>
          <Link href={can("sales.edit") ? "/m/sale" : "/m/item"}><Icon d="M12 5v14M5 12h14" />{can("sales.edit") ? "Sell" : "Find"}</Link>
          <Link href="/m/item"><Icon d="M4 5v14M8 5v14M11 5v14M15 5v14M20 5v14" />Scan</Link>
          <Link href="/actions"><Icon d="M5 12l4 4L19 6" />Actions</Link>
          <button onClick={() => setMenu(!menu)}><Icon d="M4 6h16M4 12h16M4 18h16" />More</button>
        </nav>
      </div>
      {menu && <div className="backdrop" onClick={() => setMenu(false)} />}
      {command && <CommandBar onClose={() => setCommand(false)} can={can} />}
      <Toaster />
    </SessionContext.Provider>
  );
}
