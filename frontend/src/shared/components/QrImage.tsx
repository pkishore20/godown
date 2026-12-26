"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";

export default function QrImage({ text, size = 220 }: { text: string; size?: number }) {
    const [src, setSrc] = useState("");
    useEffect(() => {
        QRCode.toDataURL(text, { width: size, margin: 1 }).then(setSrc);
    }, [text, size]);
    return src ? <img src={src} width={size} height={size} alt="Payment QR code" /> : null;
}
