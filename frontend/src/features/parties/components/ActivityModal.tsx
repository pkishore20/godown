"use client";
import Link from "next/link";
import { Modal } from "@/shared/components/Modal";
import { State } from "@/shared/components/State";
import { useApi } from "@/shared/hooks/useApi";
import { day } from "@/shared/lib/format";

type Entry = { id: number; at: string; title: string; detail: string | null; link: string | null; by: string };

const time = (v: string) => new Date(v).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }).toUpperCase();

/** Everything done for one customer or vendor, newest first. */
export function ActivityTimeline({ path }: { path: string }) {
    const { data, error } = useApi<Entry[]>(path);
    return !data ? (
            <State error={error} loading />
        ) : (
            <ol className="timeline">
                {data.map((e) => (
                    <li key={e.id}>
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
                            {e.link && <Link href={e.link}>View details</Link>}
                        </div>
                    </li>
                ))}
            </ol>
        );
}

/** The same timeline as a popup, for the list screen. */
export function ActivityModal({ path, name, onClose }: { path: string; name: string; onClose: () => void }) {
    return (
        <Modal title={`Activity log · ${name}`} onClose={onClose}>
            <ActivityTimeline path={path} />
        </Modal>
    );
}
