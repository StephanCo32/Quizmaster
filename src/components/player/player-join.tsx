"use client";

import { ArrowRight, Radio } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NO_CONNECTION, send } from "@/lib/ui/send";

export function PlayerJoin({ initialCode = "" }: { initialCode?: string }) {
    const router = useRouter();
    const [partyCode, setPartyCode] = useState(initialCode);
    const [nickname, setNickname] = useState("");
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
            <div className="auth-grid">
                <section className="auth-intro">
                    <p className="broadcast-kicker">Rein in die Runde</p>
                    <h1>Mitspielen</h1>
                    <p>Gib den Code vom Fernseher ein, wähle deinen Namen und nimm Platz in der Lobby.</p>
                    <Link className="back-link" href="/wall">
                        Wall Go ohne Host
                    </Link>
                    <Link className="back-link" href="/wall/solo">
                        Wall Go gegen den Computer
                    </Link>
                    <Link className="back-link" href="/host">
                        Host-Anmeldung
                    </Link>
                </section>
                <form className="broadcast-panel auth-panel" onSubmit={submit}>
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
            </div>
        </main>
    );
}
