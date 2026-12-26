import { useApi } from "@/shared/hooks/useApi";
import type { GatewaySetup, PublicPayLink } from "../types";

export const useGatewaySetup = () => useApi<GatewaySetup>("settings/payments");
/** Open to anyone holding the link; no sign-in. */
export const usePublicPayLink = (token: string) => useApi<PublicPayLink>(`public/pay/${token}`);
