const ONES = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

const two = (n: number) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim());

function whole(n: number): string {
    const parts: string[] = [];
    const crore = Math.floor(n / 1e7),
        lakh = Math.floor(n / 1e5) % 100,
        thousand = Math.floor(n / 1000) % 100,
        hundred = Math.floor(n / 100) % 10;
    if (crore) parts.push(`${whole(crore)} Crore`);
    if (lakh) parts.push(`${two(lakh)} Lakh`);
    if (thousand) parts.push(`${two(thousand)} Thousand`);
    if (hundred) parts.push(`${ONES[hundred]} Hundred`);
    if (n % 100) parts.push(two(n % 100));
    return parts.join(" ");
}

export function rupeesInWords(amount: number): string {
    const paise = Math.round(amount * 100);
    const r = Math.floor(paise / 100),
        p = paise % 100;
    return `Rupees ${whole(r) || "Zero"}${p ? ` and ${two(p)} Paise` : ""} only`;
}
