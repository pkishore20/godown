"use client";
import { useEffect, useState } from "react";

const EVERY = 2000;

/** Name, company and role, one at a time, each sliding in from the side. */
export function Ticker({ name, company, role }: { name: string; company: string; role: string }) {
    const [step, setStep] = useState(0);
    useEffect(() => {
        const timer = setInterval(() => setStep((n) => n + 1), EVERY);
        return () => clearInterval(timer);
    }, []);
    const lines = [name, company, role];
    return (
        <span className="who" title={lines.join(" · ")}>
            {/* A new key each step replays the slide. */}
            <span key={step} className="tick">
                {lines[step % lines.length]}
            </span>
        </span>
    );
}
