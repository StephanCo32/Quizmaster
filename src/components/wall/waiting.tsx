"use client";

import { useState, type ReactNode } from "react";
import { QrCode } from "@/components/ui/join-qr";
import { MAX_SEATS, type WallView } from "@/lib/wall/game";
import { colorVars } from "./board";

// Before the first game of a round without a Host: who is here, how to invite, and the start.
export function WaitingRoom(props: { view: WallView; code: string; onStart: () => void; children: ReactNode }) {
    const { view, code, onStart, children } = props;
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
                    <li key={player.id}>
                        {view.colors[player.id] !== undefined && (
                            <span className="wall-dot" style={colorVars(view, player.id)} aria-hidden="true" />
                        )}
                        {player.name}
                    </li>
                ))}
            </ul>
            {children}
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
