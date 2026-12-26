"use client";
import Link from "next/link";
import { PageHead } from "@/shared/components/PageHead";
import { MODULES } from "@/shared/constants/navigation";
import { useSession } from "@/shared/hooks/useSession";

export default function ModuleMapScreen() {
    const { can } = useSession();
    return (
        <>
            <PageHead title="Module map" note="Every screen, grouped by area." />
            <div className="cols">
                {MODULES.filter((m) => !m.perm || can(m.perm)).map((m) => (
                    <section key={m.text} className="card">
                        <h2>{m.text}</h2>
                        <ul className="plain">
                            {m.links
                                .filter((l) => !l.perm || can(l.perm))
                                .map((l) => (
                                    <li key={l.href}>
                                        <Link href={l.href}>{l.text}</Link>
                                    </li>
                                ))}
                        </ul>
                    </section>
                ))}
            </div>
        </>
    );
}
