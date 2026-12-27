"use client";
import { useTrustScore } from "@/features/advisor/hooks/useAdvisor";
import { PageHead } from "@/shared/components/PageHead";
import { AnalyticsPanel, Stat } from "@/shared/components/Stat";
import { State } from "@/shared/components/State";

export default function TrustScreen() {
    const { data: d, error } = useTrustScore();
    if (!d) return <State error={error} loading />;
    return (
        <>
            <PageHead title="Trust score" note="How far the numbers on screen can be believed." />
            <AnalyticsPanel>
                <div className="stats">
                    <Stat title="Score out of 100" value={d.score} tone={d.score >= 70 ? "good" : "bad"} />
                </div>
            </AnalyticsPanel>
            <div className="card">
                {d.parts.map((p) => (
                    <div key={p.label} style={{ marginBottom: 14 }}>
                        <strong>{p.label}</strong>{" "}
                        <span className="mono">
                            {p.score}/{p.max}
                        </span>
                        <div className="muted">{p.hint}</div>
                        <progress value={p.score} max={p.max} style={{ width: "100%" }} />
                    </div>
                ))}
            </div>
        </>
    );
}
