import { usePathname } from "next/navigation";
import { useSession } from "@/shared/hooks/useSession";

/** Which module a page belongs to, so shared parts such as Export can ask for that module's right. */
const PAGES: [string, string][] = [
    ["/items", "items"],
    ["/stock", "stock"],
    ["/sales", "sales"],
    ["/directory/customers", "sales"],
    ["/purchases", "purchases"],
    ["/directory/vendors", "purchases"],
    ["/accounts", "accounts"],
    ["/reports", "reports"],
];

/** True when the role has this right on the module of the current page, or the page belongs to none. */
export function useAccess() {
    const path = usePathname();
    const { can } = useSession();
    const found = PAGES.find(([prefix]) => path === prefix || path.startsWith(prefix + "/"))?.[1];
    return (action: string) => !found || can(`${found}.${action}`);
}
