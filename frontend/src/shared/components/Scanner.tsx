"use client";
import { useEffect, useRef, useState } from "react";

/** Code entry with optional camera scanning (Chrome on Android has BarcodeDetector). */
export default function Scanner({ onCode }: { onCode: (code: string) => void }) {
    const [code, setCode] = useState("");
    const [camera, setCamera] = useState(false);
    const [problem, setProblem] = useState("");
    const video = useRef<HTMLVideoElement>(null);
    const handler = useRef(onCode);
    handler.current = onCode;

    useEffect(() => {
        if (!camera) return;
        let stream: MediaStream | null = null;
        let timer: ReturnType<typeof setInterval>;
        let stopped = false;
        (async () => {
            try {
                const Detector = (window as any).BarcodeDetector;
                if (!Detector) throw new Error("This browser cannot scan with the camera. Type the code instead.");
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
                if (stopped) return stream.getTracks().forEach((t) => t.stop());
                video.current!.srcObject = stream;
                await video.current!.play();
                const detector = new Detector();
                timer = setInterval(async () => {
                    const found = await detector.detect(video.current).catch(() => []);
                    if (found[0] && !stopped) {
                        stopped = true;
                        setCamera(false);
                        handler.current(found[0].rawValue);
                    }
                }, 250);
            } catch (e) {
                setProblem((e as Error).message);
                setCamera(false);
            }
        })();
        return () => {
            stopped = true;
            clearInterval(timer);
            stream?.getTracks().forEach((t) => t.stop());
        };
    }, [camera]);

    return (
        <div className="card">
            <form
                className="actions"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (code.trim()) {
                        onCode(code.trim());
                        setCode("");
                    }
                }}
            >
                <input
                    style={{ flex: 1, width: "auto" }}
                    placeholder="Barcode or item code"
                    aria-label="Barcode or item code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                />
                <button>Add</button>
                <button
                    type="button"
                    className="primary"
                    onClick={() => {
                        setProblem("");
                        setCamera(!camera);
                    }}
                >
                    {camera ? "Stop" : "Scan"}
                </button>
            </form>
            {camera && <video ref={video} playsInline muted style={{ width: "100%", borderRadius: 8, marginTop: 8 }} />}
            {problem && <p className="bad">{problem}</p>}
        </div>
    );
}
