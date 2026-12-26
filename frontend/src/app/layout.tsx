import "./globals.css";
import type { Metadata, Viewport } from "next";
import Pwa from "@/shared/components/Pwa";

export const metadata: Metadata = {
    title: { default: "Godown — stock you can trust", template: "%s · Godown" },
    description: "Inventory, billing, purchases and GST for traders and distributors.",
    manifest: "/manifest.webmanifest",
    appleWebApp: { capable: true, title: "Godown" },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#1e2230", width: "device-width", initialScale: 1, viewportFit: "cover" };

const theme = `try{var t=localStorage.getItem("theme");if(t)document.documentElement.dataset.theme=t}catch(e){}`;

export default function Root({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en-IN" suppressHydrationWarning>
            <head>
                <script dangerouslySetInnerHTML={{ __html: theme }} />
            </head>
            <body>
                {children}
                <Pwa />
            </body>
        </html>
    );
}
