import Link from "next/link";
import { InstallButton } from "@/shared/components/Pwa";
import "../landing.css";

const GROUPS: [string, [string, string][]][] = [
    [
        "Stock you can rely on",
        [
            ["Trust score", "One number for how far today's stock figures can be believed."],
            ["Batch and expiry", "The soonest expiry is shown first."],
            ["Kits", "Sell one kit and its parts leave the shelf."],
            ["Pack sizes", "Buy in boxes, sell in pieces."],
            ["Nothing silently edited", "Cancel and raise again. The activity log remembers."],
        ],
    ],
    [
        "Money that adds up",
        [
            ["Leak watch", "Below-cost sales, big discounts, write-offs and short cash on one page."],
            ["Close the day", "Count the drawer and see the gap before anyone leaves."],
            ["Three-way match", "Order, receipt and bill compared line by line."],
            ["Collect by link", "A UPI QR your customer can open."],
            ["Auto-match receipts", "Bank lines find their invoices."],
        ],
    ],
    [
        "Work that gets done",
        [
            ["Decisions, not dashboards", "Buy this, collect that, clear the other."],
            ["Reorder list", "Counts what is already on the way before asking you to buy."],
            ["Team missions", "Shelf counts and collections as daily targets."],
            ["Tally export", "Your accountant gets vouchers, not screenshots."],
            ["Installs like an app", "Add it from Chrome to any phone."],
        ],
    ],
];

export default function LandingScreen() {
    return (
        <div className="lp">
            <header>
                <span className="brand">
                    <b>G</b> Godown
                </span>
                <nav>
                    <Link href="/login">Sign in</Link>
                    <Link className="button primary" href="/register">
                        Start free
                    </Link>
                </nav>
            </header>
            <main>
                <section className="hero">
                    <h1>Inventory and GST billing for Indian businesses</h1>
                    <p>
                        Track stock across warehouses, bill customers, buy from suppliers and follow up dues. One place for traders and
                        distributors, on the computer and the phone.
                    </p>
                    <div className="actions">
                        <Link className="button primary" href="/register">
                            Create your account
                        </Link>
                        <InstallButton />
                    </div>
                    <img
                        className="shot"
                        src="/screen-home.png"
                        width="1280"
                        height="800"
                        alt="The Godown dashboard showing sales activity, inventory summary and a sales chart"
                    />
                </section>
                <section>
                    <h2>15 things we do that a spreadsheet won&apos;t</h2>
                    <div className="groups">
                        {GROUPS.map(([title, items]) => (
                            <div key={title}>
                                <h3>{title}</h3>
                                <dl>
                                    {items.map(([t, d]) => (
                                        <div key={t}>
                                            <dt>{t}</dt>
                                            <dd>{d}</dd>
                                        </div>
                                    ))}
                                </dl>
                            </div>
                        ))}
                    </div>
                </section>
                <section className="end">
                    <h2>Know what you have before you sell it.</h2>
                    <Link className="button primary" href="/register">
                        Start free
                    </Link>
                </section>
            </main>
            <footer>Godown · Inventory for GST businesses</footer>
        </div>
    );
}
