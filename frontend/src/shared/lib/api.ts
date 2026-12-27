export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
    ) {
        super(message);
    }
}

const cookie = (name: string) =>
    decodeURIComponent(
        document.cookie
            .split("; ")
            .find((c) => c.startsWith(name + "="))
            ?.split("=")[1] ?? "",
    );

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

/** Posts data and saves the file the server sends back. */
export async function download(path: string, body: unknown, filename: string) {
    if (!cookie("XSRF-TOKEN")) await fetch("/sanctum/csrf-cookie");
    const res = await fetch(`/api/v1/${path}`, {
        method: "POST",
        headers: { Accept: "application/json", "Content-Type": "application/json", "X-XSRF-TOKEN": cookie("XSRF-TOKEN") },
        body: JSON.stringify(body),
    }).catch(() => null);
    if (!res?.ok) throw new ApiError("The file could not be made.", res?.status ?? 0);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(await res.blob());
    link.download = filename;
    link.click();
    URL.revokeObjectURL(link.href);
}
