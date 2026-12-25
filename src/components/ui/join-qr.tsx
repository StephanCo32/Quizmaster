"use client";

import qrcode from "qrcode-generator";
import { useSyncExternalStore } from "react";

const subscribe = () => () => undefined;

// Scanning opens the join form with the code already filled in.
export function JoinQr({ partyCode }: { partyCode: string }) {
    return <QrCode path={`/join/${partyCode}`} label="QR-Code zum Beitreten" caption="Scannen zum Mitmachen" />;
}

export function QrCode({ path: target, label, caption }: { path: string; label: string; caption: string }) {
    const origin = useSyncExternalStore(
        subscribe,
        () => window.location.origin,
        () => null,
    );
    if (!origin) return null;
    const url = `${origin}${target}`;
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    const size = qr.getModuleCount();
    let path = "";
    for (let row = 0; row < size; row++)
        for (let column = 0; column < size; column++) if (qr.isDark(row, column)) path += `M${column} ${row}h1v1h-1z`;

    return (
        <figure className="join-qr">
            <svg
                viewBox={`-4 -4 ${size + 8} ${size + 8}`}
                role="img"
                aria-label={`${label}: ${url}`}
                shapeRendering="crispEdges"
            >
                <rect x={-4} y={-4} width={size + 8} height={size + 8} fill="#fff" />
                <path d={path} fill="#101324" />
            </svg>
            <figcaption>{caption}</figcaption>
        </figure>
    );
}
