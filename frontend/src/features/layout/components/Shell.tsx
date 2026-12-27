"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { signOut } from "@/features/auth/api";
import CommandBar from "@/features/layout/components/CommandBar";
import { Notifications } from "@/features/layout/components/Notifications";
import { NEW_KEYS } from "@/features/layout/constants";
import { Ticker } from "@/features/layout/components/Ticker";
import { Icon } from "@/shared/components/Icon";
import { Toaster } from "@/shared/components/Toaster";
import { ToolbarContext } from "@/shared/components/Toolbar";
import { MODULES } from "@/shared/constants/navigation";
import { useApi } from "@/shared/hooks/useApi";
import { allows, SessionContext } from "@/shared/hooks/useSession";
import type { Session } from "@/shared/types";

export default function Shell({ children }: { children: ReactNode }) {
    const path = usePathname();
    const router = useRouter();
    const { data: session, error, mutate } = useApi<Session>("auth/me", { revalidateOnFocus: false });
    const [command, setCommand] = useState(false);
    const [menu, setMenu] = useState(false);
    const [offline, setOffline] = useState(false);
    const [slot, setSlot] = useState<HTMLElement | null>(null);

    // A click anywhere on a date box, not just its small icon, opens the calendar.
    useEffect(() => {
        const open = (e: MouseEvent) => {
            const box = e.target;
            if (!(box instanceof HTMLInputElement) || box.type !== "date" || box.disabled || box.readOnly) return;
            try {
                box.showPicker();
            } catch {
                // Older browsers keep their own icon.
            }
        };
        document.addEventListener("click", open);
        return () => document.removeEventListener("click", open);
    }, []);
    useEffect(() => {
        if (error?.status === 401) router.replace("/login");
    }, [error, router]);
    useEffect(() => setMenu(false), [path]);
    useEffect(() => {
        const sync = () => setOffline(!navigator.onLine);
        sync();
        window.addEventListener("online", sync);
        window.addEventListener("offline", sync);
        let chord = 0;
        let prefix = "";
        const key = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
                e.preventDefault();
                setCommand(true);
                return;
            }
            const t = e.target as HTMLElement;
            if (e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
            const k = e.key.toLowerCase();
            if (e.key === "?") return router.push("/settings/shortcuts");
            if (Date.now() - chord < 1200) {
                const dest = prefix === "g" ? MODULES.find((m) => m.key === k)?.href : NEW_KEYS[k]?.[0];
                chord = 0;
                if (dest) router.push(dest);
            } else if (k === "g" || k === "n") {
                chord = Date.now();
                prefix = k;
            }
        };
        window.addEventListener("keydown", key);
        return () => {
            window.removeEventListener("keydown", key);
            window.removeEventListener("online", sync);
            window.removeEventListener("offline", sync);
        };
    }, [router]);

    if (!session)
        return (
            <div className="splash">
                {error && error.status !== 401 ? (
                    <>
                        <p>{error.message}</p>
                        <button onClick={() => mutate()}>Try again</button>
                    </>
                ) : (
                    "Opening your godown…"
                )}
            </div>
        );

    const can = (p: string) => allows(session.permissions, p);
    const modules = MODULES.filter((m) => !m.perm || can(m.perm)).flatMap((m) => {
        const open = m.links.filter((l) => !l.perm || can(l.perm));
        if (!open.length) return [];
        return [{ ...m, href: open.some((l) => l.href === m.href) ? m.href : open[0].href }];
    });
    const match = (href: string) => path === href || path.startsWith(href + "/");
    // A page with no tab of its own still belongs to the module its address starts with.
    const current =
        modules.find((m) => m.links.some((l) => match(l.href))) ??
        modules.find((m) => path.startsWith(`/${m.href.split("/")[1]}/`)) ??
        modules[0];
    const links = current.links.filter((l) => !l.perm || can(l.perm));
    const active = links.filter((l) => match(l.href)).sort((a, b) => b.href.length - a.href.length)[0];
    const phone = match("/m");
    const title = phone ? "Phone mode" : current.text;
    const logout = async () => {
        await signOut().catch(() => {});
        window.location.href = "/login";
    };

    return (
        <SessionContext.Provider value={session}>
            <div className="shell">
                <aside className={menu ? "side open" : "side"}>
                    <Link href="/home" className="brand">
                        <b>G</b> Godown
                    </Link>
                    <nav aria-label="Modules">
                        {modules.map((m) => (
                            <Link key={m.text} href={m.href} className={m === current ? "on" : undefined}>
                                <Icon d={m === current ? "M4 12h16m-6-6 6 6-6 6" : m.icon} />
                                <span>{m.text}</span>
                            </Link>
                        ))}
                    </nav>
                    <Link href="/m" className="phone-link">
                        Phone mode
                    </Link>
                    <button className="ghost" onClick={logout}>
                        Sign out
                    </button>
                </aside>
                <div className="main">
                    <header className="top">
                        <button className="burger" aria-label="Menu" onClick={() => setMenu(!menu)}>
                            ☰
                        </button>
                        <button className="round back" aria-label="Go back" onClick={() => router.back()}>
                            <Icon d="M15 5l-7 7 7 7" />
                        </button>
                        <div className="title">{title}</div>
                        <Ticker name={session.user.name} company={session.company.name} role={session.user.role} />
                        {can("notifications.view") && <Notifications />}
                        <span className="avatar" aria-hidden>
                            {session.user.name.charAt(0)}
                        </span>
                    </header>
                    <div className="bar">
                    <nav className="crumbs" aria-label="Breadcrumb">
                        <Link href="/home">Home</Link>
                        {!phone && current.href !== "/home" && current.text !== active?.text && <Link href={current.href}>{current.text}</Link>}
                        {phone ? <span>Phone mode</span> : active && <Link href={active.href}>{active.text}</Link>}
                    </nav>
                    <div className="bar-slot" ref={setSlot} />
                    </div>
                    {!phone && links.length > 1 && (
                        <nav className="pills" aria-label={`${current.text} pages`}>
                            {links.map((l) => (
                                <Link key={l.href} href={l.href} className={l === active ? "on" : undefined}>
                                    {l.text}
                                </Link>
                            ))}
                        </nav>
                    )}
                    {offline && (
                        <div className="offline">
                            You are offline. You can look around, but nothing will save until the connection returns.
                        </div>
                    )}
                    <main>
                        <ToolbarContext.Provider value={{ slot, crumb: active?.text ?? current.text }}>
                            {children}
                        </ToolbarContext.Provider>
                    </main>
                </div>
                <nav className="bottom" aria-label="Quick actions">
                    <Link href="/m" className={match("/m") ? "on" : undefined}>
                        <Icon d={modules[0].icon} />
                        Home
                    </Link>
                    <Link href={can("sales.create") ? "/m/sale" : "/m/item"}>
                        <Icon d="M12 5v14M5 12h14" />
                        {can("sales.create") ? "Sell" : "Find"}
                    </Link>
                    <Link href="/m/item">
                        <Icon d="M4 5v14M8 5v14M11 5v14M15 5v14M20 5v14" />
                        Scan
                    </Link>
                    <Link href="/actions">
                        <Icon d="M5 12l4 4L19 6" />
                        Actions
                    </Link>
                    <button onClick={() => setMenu(!menu)}>
                        <Icon d="M4 6h16M4 12h16M4 18h16" />
                        More
                    </button>
                </nav>
            </div>
            {menu && <div className="backdrop" onClick={() => setMenu(false)} />}
            {command && <CommandBar onClose={() => setCommand(false)} can={can} />}
            <Toaster />
        </SessionContext.Provider>
    );
}
