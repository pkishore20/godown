"use client";
import { useState } from "react";
import { changePassword } from "@/features/settings/api";
import { Form } from "@/shared/components/Form";
import { PageHead } from "@/shared/components/PageHead";
import { InstallButton } from "@/shared/components/Pwa";

export default function GeneralScreen() {
    const [theme, setTheme] = useState(() => (typeof window === "undefined" ? "" : (localStorage.getItem("theme") ?? "")));
    const apply = (t: string) => {
        setTheme(t);
        if (t) {
            localStorage.setItem("theme", t);
            document.documentElement.dataset.theme = t;
        } else {
            localStorage.removeItem("theme");
            delete document.documentElement.dataset.theme;
        }
    };
    return (
        <>
            <PageHead title="General" />
            <section className="card">
                <h2>Appearance</h2>
                <div className="actions">
                    {[
                        ["", "Light"],
                        ["dark", "Dark"],
                    ].map(([v, l]) => (
                        <button key={l} className={theme === v ? "primary" : undefined} onClick={() => apply(v)}>
                            {l}
                        </button>
                    ))}
                </div>
            </section>
            <section className="card">
                <h2>App on this device</h2>
                <InstallButton />
            </section>
            <section className="card">
                <h2>Change password</h2>
                <Form
                    fields={[
                        { name: "current", label: "Current password", type: "password", required: true },
                        {
                            name: "password",
                            label: "New password",
                            type: "password",
                            required: true,
                            hint: "8+ characters with letters and numbers",
                        },
                    ]}
                    submit="Change password"
                    onSubmit={(v) => changePassword(v)}
                />
            </section>
        </>
    );
}
