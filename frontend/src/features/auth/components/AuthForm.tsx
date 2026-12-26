"use client";
import Link from "next/link";
import { signIn, signUp } from "@/features/auth/api";
import { Form, type Field } from "@/shared/components/Form";
import { Toaster } from "@/shared/components/Toaster";
import { STATES } from "@/shared/constants/states";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
    const login = mode === "login";
    const fields: Field[] = [
        ...(login
            ? []
            : [
                  { name: "company", label: "Business name", required: true },
                  { name: "state_code", label: "State", type: "select" as const, options: STATES, required: true },
                  { name: "name", label: "Your name", required: true },
              ]),
        { name: "email", label: "Email", type: "email", required: true },
        {
            name: "password",
            label: "Password",
            type: "password",
            required: true,
            hint: login ? undefined : "8+ characters with letters and numbers",
        },
        ...(login ? [{ name: "remember", label: "Keep me signed in", type: "checkbox" as const }] : []),
    ];
    return (
        <main className="auth">
            <div className="card">
                <span className="brand">
                    <b>G</b> Godown
                </span>
                <h1>{login ? "Sign in" : "Create your account"}</h1>
                <p className="muted">{login ? "Welcome back to your godown." : "You become the owner. Add your team afterwards."}</p>
                <Form
                    fields={fields}
                    initial={{ state_code: "33" }}
                    submit={login ? "Sign in" : "Create account"}
                    onSubmit={async (v) => {
                        await (login ? signIn(v) : signUp(v));
                        window.location.href = login ? (window.innerWidth < 860 ? "/m" : "/home") : "/home/setup";
                    }}
                />
                <p>
                    {login ? (
                        <>
                            New here? <Link href="/register">Create an account</Link>
                        </>
                    ) : (
                        <>
                            Already have one? <Link href="/login">Sign in</Link>
                        </>
                    )}
                </p>
            </div>
            <Toaster />
        </main>
    );
}
