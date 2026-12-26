"use client";
import { useApi } from "@/lib/api";
import { PageHead, State, Stat } from "@/components/ui";

export default function Trust() {
  const { data: d, error } = useApi<any>("trust-score");
  if (!d) return <State error={error} loading />;
  return (
    <>
      <PageHead title="Trust score" note="How far the numbers on screen can be believed." />
      <div className="stats"><Stat title="Score out of 100" value={d.score} tone={d.score >= 70 ? "good" : "bad"} /></div>
      <div className="card">
        {d.parts.map((p: any) => (
          <div key={p.label} style={{ marginBottom: 14 }}>
            <strong>{p.label}</strong> <span className="mono">{p.score}/{p.max}</span>
            <div className="muted">{p.hint}</div>
            <progress value={p.score} max={p.max} style={{ width: "100%" }} />
          </div>
        ))}
      </div>
    </>
  );
}
