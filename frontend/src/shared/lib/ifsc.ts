/** Four letters, a zero, then six letters or digits. */
export const IFSC_SHAPE = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export type Bank = { bank: string; branch: string };

/**
 * The bank and branch an IFSC code belongs to, from the public IFSC directory.
 * Only the code is sent. Gives null when no such code exists, and throws when the directory cannot be reached.
 */
export async function lookupIfsc(code: string, signal?: AbortSignal): Promise<Bank | null> {
    const res = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(code)}`, { signal });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("IFSC lookup failed");
    const data = (await res.json()) as { BANK?: string; BRANCH?: string };
    return data.BANK ? { bank: data.BANK, branch: data.BRANCH ?? "" } : null;
}

/**
 * Why a code is not a valid IFSC code, in words the user can act on, or null when it is valid.
 * The rule is the RBI one: 11 characters, a 4-letter bank code, the digit 0, then a 6-character branch code.
 */
export function ifscProblem(code: string): string | null {
    if (code.length !== 11) return `An IFSC code has 11 characters. This has ${code.length}.`;
    if (!/^[A-Z]{4}/.test(code)) return "The first four characters are the bank code and must be letters.";
    if (code[4] === "O") return "The fifth character must be the digit 0 (zero), not the letter O.";
    if (code[4] !== "0") return "The fifth character must be the digit 0 (zero).";
    if (!/^[A-Z0-9]{6}$/.test(code.slice(5))) return "The last six characters (the branch code) must be letters or digits.";
    return null;
}
