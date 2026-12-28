"use client";

import { useState } from "react";
import { QrCode } from "@/components/ui/join-qr";
import { MAX_SEATS, type WallView } from "@/lib/wall/game";

// Before the first game of a round without a Host: who is here, how to invite, and the start.
export function WaitingRoom({ view, code, onStart }: { view: WallView; code: string; onStart: () => void }) {
    const [copied, setCopied] = useState(false);
    const first = view.players[0]?.id === view.you;

    async function invite() {
        const url = `${location.origin}/wall/${code}`;
        try {
            if (navigator.share) await navigator.share({ title: "Wall Go", url });
            else {
                await navigator.clipboard.writeText(url);
                setCopied(true);
            }
        } catch {
            // Closing the share sheet is not an error, and the code is on screen anyway.
        }
    }

    return (
        <section className="wall-waiting">
            <p>
                Code: <strong>{code}</strong>
            </p>
            <QrCode path={`/wall/${code}`} label="QR-Code zum Mitspielen" caption="Scannen und mitspielen" />
            <button className="wall-invite" type="button" onClick={() => void invite()}>
                {copied ? "Link kopiert" : "Link teilen"}
            </button>
            <ul aria-label="Dabei">
                {view.players.map((player) => (
                    <li key={player.id}>{player.name}</li>
                ))}
            </ul>
            {first ? (
                <button className="broadcast-action" type="button" disabled={view.players.length < 2} onClick={onStart}>
                    {view.players.length < 2 ? "Warte auf Mitspieler" : "Start"}
                </button>
            ) : (
                <p>
                    {view.players.length >= MAX_SEATS ? "Alle da." : "Warte."} {view.players[0]?.name} startet die
                    Runde.
                </p>
            )}
        </section>
    );
}
