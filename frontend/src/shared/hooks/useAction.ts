import { useState } from "react";
import { mutate } from "swr";
import { toast } from "@/shared/lib/toast";

/** Runs a write once (guards double taps), reports the result and refreshes the screen. */
export function useAction() {
    const [busy, setBusy] = useState(false);
    const run = async <T>(fn: () => Promise<T>, done?: string): Promise<T | undefined> => {
        if (busy) return;
        setBusy(true);
        try {
            const result = await fn();
            if (done) toast(done);
            await mutate(() => true);
            return result ?? (true as T);
        } catch (e) {
            toast((e as Error).message, true);
        } finally {
            setBusy(false);
        }
    };
    return { busy, run };
}
