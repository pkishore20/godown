"use client";
import Link from "next/link";
import { useSetupSteps } from "@/features/dashboard/hooks/useDashboard";
import { PageHead } from "@/shared/components/PageHead";
import { InstallButton } from "@/shared/components/Pwa";
import { State } from "@/shared/components/State";

export default function SetupScreen() {
    const { data } = useSetupSteps();
    return (
        <>
            <PageHead title="Help & setup" note={data ? `${data.filter((s) => s.done).length} of ${data.length} done` : undefined} />
            {!data ? (
                <State loading />
            ) : (
                <ol className="card">
                    {data.map((s) => (
                        <li key={s.label} style={{ padding: 6 }}>
                            <Link href={s.link}>{s.label}</Link> {s.done && <span className="good">✓ Done</span>}
                        </li>
                    ))}
                </ol>
            )}
            <section className="card">
                <h2>Put Godown on your phone</h2>
                <p>Install it from Chrome and it opens full screen like any other app.</p>
                <InstallButton />
            </section>
            <section className="card">
                <h2>Quick help</h2>
                <p>
                    Press <kbd>Ctrl K</kbd> to search anything. Press <kbd>?</kbd> for all shortcuts.
                </p>
                <p>Posted papers are never edited. Cancel the wrong one and raise it again, so your books always explain themselves.</p>
            </section>
        </>
    );
}
