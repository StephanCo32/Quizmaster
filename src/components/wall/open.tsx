"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { NO_CONNECTION, send } from "@/lib/ui/send";
import { BREAK_CHOICES, type Settings } from "@/lib/wall/game";
import { WallPhone } from "./phone";

type Seat = { token: string; name: string };

// Each phone keeps its seat, so a reload or a closed tab comes straight back to it.
const seatKey = (code: string) => `wall-seat:${code}`;
const keep = (code: string, seat: Seat) => {
    try {
        localStorage.setItem(seatKey(code), JSON.stringify(seat));
    } catch {
        // A phone without storage keeps its seat until the page is left.
    }
};
function useStoredSeat(code: string) {
    const stored = useSyncExternalStore(
        () => () => undefined,
        () => {
            try {
                return localStorage.getItem(seatKey(code)) ?? "";
            } catch {
                return "";
            }
        },
        // Not known on the server.
        () => null,
    );
    return stored === null ? null : stored ? (JSON.parse(stored) as Seat) : undefined;
}

function Frame({ title, text, children }: { title: string; text: string; children: ReactNode }) {
    return (
        <main className="broadcast-shell auth-screen" lang="de">
            <div className="auth-grid">
                <section className="auth-intro">
                    <p className="broadcast-kicker">Wall Go</p>
                    <h1>{title}</h1>
                    <p>{text}</p>
                    <Link className="back-link" href="/">
                        Zur Startseite
                    </Link>
                </section>
                {children}
            </div>
        </main>
    );
}

export function NewWallRound() {
    const router = useRouter();
    const [name, setName] = useState("");
    const [breaks, setBreaks] = useState<Settings["breaks"]>("auto");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const token = crypto.randomUUID();
        const response = await send("/api/wall/open", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ token, name, breaks }),
        });
        if (!response.ok) {
            setError(response.status === 0 ? NO_CONNECTION : "Die Runde ließ sich nicht öffnen.");
            setBusy(false);
            return;
        }
        const { code } = (await response.json()) as { code: string };
        keep(code, { token, name: name.trim() });
        router.push(`/wall/${code}`);
    }

    return (
        <Frame title="Eigene Runde" text="Ohne Host und ohne Anmeldung, für 2 bis 4 Personen.">
            <form className="broadcast-panel auth-panel" onSubmit={submit}>
                <label>
                    Dein Name
                    <input required maxLength={30} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <label>
                    Mauer einreißen
                    <select
                        value={String(breaks)}
                        onChange={(event) =>
                            setBreaks(BREAK_CHOICES.find((c) => String(c.value) === event.target.value)!.value)
                        }
                    >
                        {BREAK_CHOICES.map((choice) => (
                            <option key={choice.value} value={String(choice.value)}>
                                {choice.label}
                            </option>
                        ))}
                    </select>
                </label>
                <button className="broadcast-action" type="submit" disabled={busy}>
                    Runde öffnen
                </button>
                {error && <p role="alert">{error}</p>}
            </form>
        </Frame>
    );
}

export function OpenWallRound({ code, gameId, name }: { code: string; gameId: string; name: string }) {
    const stored = useStoredSeat(code);
    const [joined, setJoined] = useState<Seat | null>(null);
    const seat = joined ?? stored;
    if (seat === null) return null;
    if (seat) return <WallPhone gameId={gameId} seat={seat} code={code} />;
    return <JoinWallRound code={code} gameId={gameId} typed={name} onJoined={setJoined} />;
}

function JoinWallRound(props: { code: string; gameId: string; typed: string; onJoined: (seat: Seat) => void }) {
    const [name, setName] = useState(props.typed);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const seat = { token: crypto.randomUUID(), name: name.trim() };
        const response = await send(`/api/wall/play/${props.gameId}`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-zeit-token": seat.token },
            body: JSON.stringify({ type: "join", name: seat.name }),
        });
        if (!response.ok) {
            const body = (await response.json().catch(() => ({}))) as { error?: string };
            setError(response.status === 409 && body.error ? body.error : NO_CONNECTION);
            setBusy(false);
            return;
        }
        keep(props.code, seat);
        props.onJoined(seat);
    }

    return (
        <Frame title="Mitspielen" text={`Du bist zur Runde ${props.code} eingeladen.`}>
            <form className="broadcast-panel auth-panel" onSubmit={submit}>
                <label>
                    Dein Name
                    <input required maxLength={30} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <button className="broadcast-action" type="submit" disabled={busy}>
                    Mitspielen
                </button>
                {error && <p role="alert">{error}</p>}
            </form>
        </Frame>
    );
}
