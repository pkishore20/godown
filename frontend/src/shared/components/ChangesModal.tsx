"use client";
import { Modal } from "@/shared/components/Modal";

export type Change = { field: string; old: string | null; new: string | null };

/** What one edit changed: each field with its old and new value. */
export function ChangesModal({ changes, onClose }: { changes: Change[]; onClose: () => void }) {
    return (
        <Modal title="Activity Details" onClose={onClose} wide>
            <table className="changes-table">
                <thead>
                    <tr>
                        <th>Field Name</th>
                        <th>Old Value</th>
                        <th>New Value</th>
                    </tr>
                </thead>
                <tbody>
                    {changes.map((c, i) => (
                        <tr key={i}>
                            <td>{c.field}</td>
                            <td>{c.old ?? "—"}</td>
                            <td>{c.new ?? "—"}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </Modal>
    );
}
