"use client";

import { ArrowRight, Bot, ChevronRight, Monitor, Play, Radio, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Poster } from "@/components/blubb/art";
import { usePlayerName } from "@/lib/ui/use-player-name";
import { useStored } from "@/lib/ui/use-stored";
import { NO_CONNECTION, send } from "@/lib/ui/send";

// A few squares of the board, as the picture for Wall Go.
const PIECES: Record<number, string> = { 1: "first", 8: "second", 11: "first", 18: "second" };
const WALLED = [2, 7, 12];

function MiniBoard() {
    return (
        <div className="start-board" aria-hidden="true">
            {[...Array(20).keys()].map((cell) => (
                <span key={cell} className={WALLED.includes(cell) ? "walled" : undefined}>
                    {PIECES[cell] && <i className={PIECES[cell]} />}
                </span>
            ))}
        </div>
    );
}

export function PlayerJoin({ initialCode = "" }: { initialCode?: string }) {
    const router = useRouter();
    const [record] = useStored("blubb.record", 0);
    const [partyCode, setPartyCode] = useState(initialCode);
    const { name: nickname, type: setNickname, remember } = usePlayerName();
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const code = partyCode.trim().toUpperCase();
        // Already a member (closed tab, typed the code again): straight back in.
        const mine = await send(`/api/play/${code}`, { cache: "no-store" });
        if (mine.ok && ((await mine.json()) as { roster: unknown[] }).roster.length > 0) {
            router.push(`/play/${code}`);
            return;
        }
        const statusResponse = await send(`/api/play/status/${code}`);
        // Not a Lobby: it may be a Wall Go round that somebody opened on their phone.
        if (statusResponse.status === 404 && (await send(`/api/wall/open/${code}`)).ok) {
            remember();
            router.push(`/wall/${code}?name=${encodeURIComponent(nickname.trim())}`);
            return;
        }
        if (!statusResponse.ok) {
            setError(statusResponse.status === 0 ? NO_CONNECTION : "Diese Lobby gibt es nicht.");
            setBusy(false);
            return;
        }
        const { status } = (await statusResponse.json()) as {
            status: { session_revision: number; joining_open: boolean; session_state: string };
        };
        if (status.session_state !== "lobby" || !status.joining_open) {
            setError("Diese Lobby nimmt gerade niemanden auf.");
            setBusy(false);
            return;
        }
        const response = await send("/api/play/join", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                partyCode: code,
                nickname,
                expectedRevision: status.session_revision,
                commandId: crypto.randomUUID(),
            }),
        });
        if (!response.ok) {
            setError(
                response.status === 0
                    ? NO_CONNECTION
                    : response.status === 409
                      ? "Der Name ist vergeben oder die Lobby hat sich geändert. Versuch es noch einmal."
                      : "Beitreten hat nicht geklappt.",
            );
            setBusy(false);
            return;
        }
        remember();
        router.push(`/play/${code}`);
    }

    return (
        <main className="broadcast-shell auth-screen">
            <header className="broadcast-header">
                <span className="broadcast-brand">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </span>
                <span className="signal-chip">
                    <Radio size={16} /> Mitspielen
                </span>
            </header>
            <div className="start-grid">
                <form className="broadcast-panel auth-panel" onSubmit={submit}>
                    <div>
                        <h1>Mitspielen</h1>
                        <p>Gib den Code vom Fernseher ein und wähle deinen Namen.</p>
                    </div>
                    <label>
                        Lobby-Code
                        <input
                            required
                            minLength={6}
                            maxLength={6}
                            pattern="[A-Za-z0-9]{6}"
                            value={partyCode}
                            onChange={(event) => setPartyCode(event.target.value)}
                        />
                    </label>
                    <label>
                        Dein Name
                        <input
                            required
                            minLength={1}
                            maxLength={30}
                            value={nickname}
                            onChange={(event) => setNickname(event.target.value)}
                        />
                    </label>
                    {error && (
                        <div className="status-notice status-error" role="alert">
                            {error}
                        </div>
                    )}
                    <button className="broadcast-action" disabled={busy} type="submit">
                        {busy ? "Trete bei …" : "Beitreten"}
                        <ArrowRight aria-hidden="true" />
                    </button>
                </form>
                <div className="start-solo">
                    <p className="broadcast-kicker">Sofort spielbar</p>
                    <section className="start-game">
                        <div className="start-poster">
                            <Poster />
                        </div>
                        <div>
                            <h2>Tiefenblubb</h2>
                            <p>Blasen schießen, Ketten sprengen, Rekord jagen.</p>
                            {record > 0 && <p className="start-record">Rekord {record.toLocaleString("de-DE")}</p>}
                        </div>
                        <div className="start-choices">
                            <Link className="start-play" href="/blubb">
                                <Play aria-hidden="true" />
                                Tiefenblubb spielen
                            </Link>
                        </div>
                    </section>
                    <section className="start-game">
                        <MiniBoard />
                        <div>
                            <h2>Wall Go</h2>
                            <p>Zieh deine Figuren, bau Mauern, sichere dir die meisten Felder.</p>
                        </div>
                        <div className="start-choices">
                            <Link className="start-friends" href="/wall">
                                <Users aria-hidden="true" />
                                Mit Freunden
                            </Link>
                            <Link className="start-computer" href="/wall/solo">
                                <Bot aria-hidden="true" />
                                Gegen Computer
                            </Link>
                        </div>
                    </section>
                </div>
                <Link className="start-host" href="/host">
                    <Monitor size={18} aria-hidden="true" />
                    Gastgeber-Anmeldung
                    <ChevronRight size={18} aria-hidden="true" />
                </Link>
            </div>
        </main>
    );
}
