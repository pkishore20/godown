"use client";
import Link from "next/link";
import { useState } from "react";
import { ChangesModal, type Change } from "@/shared/components/ChangesModal";
import { Modal } from "@/shared/components/Modal";
import { State } from "@/shared/components/State";
import { useApi } from "@/shared/hooks/useApi";
import { day } from "@/shared/lib/format";

type Entry = { id: number; at: string; title: string; detail: string | null; link: string | null; by: string; changes?: Change[] };

/** How an entry reads at a glance: red for cancelled, green for money and approvals, amber for edits. */
const tone = (title: string) =>
    /cancel|reject|declin|delet/i.test(title)
        ? "bad"
        : /receiv|made|approv|accept|paid/i.test(title)
          ? "good"
          : /updat|progress/i.test(title)
            ? "warn"
            : "info";

const time = (v: string) => new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }).toUpperCase();

/** Everything done for one customer or vendor, newest first. */
export function ActivityTimeline({ path }: { path: string }) {
    const { data, error } = useApi<Entry[]>(path);
    const [shown, setShown] = useState<Change[] | null>(null);
    if (!data) return <State error={error} loading />;
    if (!data.length) return <p className="muted">No activity recorded yet.</p>;
    return (
        <>
            <ol className="timeline">
                {data.map((e) => (
                    <li key={e.id} data-tone={tone(e.title)}>
                        <time dateTime={e.at}>
                            {time(e.at)}
                            <br />
                            {day(e.at)}
                        </time>
                        <div>
                            <b>{e.title}</b>
                            {e.detail && <span>{e.detail}</span>}
                            <span>
                                Performed by : <strong>{e.by}</strong>
                            </span>
                            {e.changes?.length ? (
                                <button type="button" className="link-btn" onClick={() => setShown(e.changes!)}>
                                    View details
                                </button>
                            ) : (
                                e.link && <Link href={e.link}>View details</Link>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
            {shown && <ChangesModal changes={shown} onClose={() => setShown(null)} />}
        </>
    );
}

/** The same timeline as a popup, for the list screen. */
export function ActivityModal({ path, name, onClose }: { path: string; name: string; onClose: () => void }) {
    return (
        <Modal title={`Activity log · ${name}`} onClose={onClose} wide>
            <ActivityTimeline path={path} />
        </Modal>
    );
}
