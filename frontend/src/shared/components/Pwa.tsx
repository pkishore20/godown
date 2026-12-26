"use client";
import { useEffect, useState } from "react";

let deferred: any = null;

/** Registers the service worker and remembers Chrome's install prompt. */
export default function Pwa() {
    useEffect(() => {
        window.addEventListener("beforeinstallprompt", (e) => {
            e.preventDefault();
            deferred = e;
            window.dispatchEvent(new Event("installable"));
        });
        if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
            navigator.serviceWorker.register("/sw.js").catch(() => {});
        }
    }, []);
    return null;
}

export function InstallButton({ className = "" }: { className?: string }) {
    const [state, setState] = useState<"hidden" | "ready" | "help">("hidden");
    const [help, setHelp] = useState(false);
    useEffect(() => {
        const sync = () => setState(window.matchMedia("(display-mode: standalone)").matches ? "hidden" : deferred ? "ready" : "help");
        sync();
        window.addEventListener("installable", sync);
        return () => window.removeEventListener("installable", sync);
    }, []);
    if (state === "hidden") return null;
    const install = async () => {
        if (!deferred) return setHelp(true);
        deferred.prompt();
        const { outcome } = await deferred.userChoice;
        deferred = null;
        setState(outcome === "accepted" ? "hidden" : "help");
    };
    return (
        <>
            <button className={`primary ${className}`} onClick={install}>
                Install the app
            </button>
            {help && <p className="muted">In Chrome, open the ⋮ menu and choose “Add to Home screen” or “Install app”.</p>}
        </>
    );
}
