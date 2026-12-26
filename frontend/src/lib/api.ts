import useSWR, { mutate, type SWRConfiguration } from "swr";

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

const cookie = (name: string) =>
  decodeURIComponent(document.cookie.split("; ").find((c) => c.startsWith(name + "="))?.split("=")[1] ?? "");

export async function api<T = any>(path: string, method = "GET", body?: unknown): Promise<T> {
  if (method !== "GET" && !cookie("XSRF-TOKEN")) await fetch("/sanctum/csrf-cookie");
  const isForm = typeof FormData !== "undefined" && body instanceof FormData;
  const send = () =>
    fetch(`/api/v1/${path}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
        "X-XSRF-TOKEN": cookie("XSRF-TOKEN"),
      },
      body: body ? (isForm ? (body as FormData) : JSON.stringify(body)) : undefined,
    });
  let res = await send().catch(() => null);
  if (res?.status === 419) {
    await fetch("/sanctum/csrf-cookie");
    res = await send().catch(() => null);
  }
  if (!res) throw new ApiError("You appear to be offline. Nothing was saved.", 0);
  // Signed out elsewhere or expired: do not leave old figures on screen.
  if (res.status === 401 && !path.startsWith("auth/") && !path.startsWith("public/")) window.location.href = "/login";
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const first = data.errors ? (Object.values(data.errors)[0] as string[])[0] : null;
    throw new ApiError(first || data.message || "Something went wrong.", res.status);
  }
  return data as T;
}

export function useApi<T = any>(path: string | null, config?: SWRConfiguration) {
  return useSWR<T, ApiError>(path, (p: string) => api<T>(p), { shouldRetryOnError: false, ...config });
}

/** Every row of a paged list, for pickers and scanners where a cut-off list hides stock. */
export function useAll<T = any>(path: string | null) {
  return useSWR<{ data: T[] }, ApiError>(path && `all:${path}`, async () => {
    const at = (page: number) => api<Page<T>>(`${path}${path!.includes("?") ? "&" : "?"}per_page=500&page=${page}`);
    const first = await at(1);
    const rest = await Promise.all(Array.from({ length: first.last_page - 1 }, (_, n) => at(n + 2)));
    return { data: [first, ...rest].flatMap((p) => p.data) };
  }, { shouldRetryOnError: false });
}

/** Re-fetch everything on screen after a write. */
export const refresh = () => mutate(() => true);

export type Page<T> = { data: T[]; total: number; current_page: number; last_page: number };
