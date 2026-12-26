/** Shows a short message; the Toaster component listens for it. */
export function toast(message: string, bad = false) {
    window.dispatchEvent(new CustomEvent("toast", { detail: { message, bad } }));
}
