"use client";

import { Trophy, UserRoundX } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DisplayLink } from "@/components/host/party/display-link";
import type { HostParty } from "@/components/host/party/use-host-party";
import { JoinQr } from "@/components/ui/join-qr";
import { EveningStanding } from "./evening-standing";
import type { PartyGame } from "@/lib/party-game/types";
import { send } from "@/lib/ui/send";
import { DEFAULT_SETTINGS } from "@/lib/hammer/game";
import { DEFAULT_SETTINGS as RANK_SETTINGS } from "@/lib/rangelei/game";
import { BREAK_CHOICES, DEFAULT_SETTINGS as WALL_SETTINGS, type Settings as WallSettings } from "@/lib/wall/game";
import { DEFAULT_MINUTES, DEFAULT_ROUNDS, MAX_PLAYERS } from "@/lib/zeit/game";

// The Host's Lobby: who is there, and which of the games comes now.
export function LobbyHub({ host, game }: { host: HostParty; game: PartyGame }) {
    const router = useRouter();
    const { party, roster, joiningOpen, canWrite, refresh, command, error } = host;
    const players = roster.filter((member) => member.access_status === "joined");
    const [rounds, setRounds] = useState(String(DEFAULT_ROUNDS));
    const [minutes, setMinutes] = useState(String(DEFAULT_MINUTES));
    const [money, setMoney] = useState("1000");
    const [budget, setBudget] = useState(String(DEFAULT_SETTINGS.startMoney));
    const [lives, setLives] = useState(String(RANK_SETTINGS.lives));
    const [breaks, setBreaks] = useState<WallSettings["breaks"]>(WALL_SETTINGS.breaks);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");

    // A new Lobby opens by itself: the QR code is what the Host needs first.
    const opening = useRef(false);
    useEffect(() => {
        if (party.game_session_state !== "setup" || opening.current) return;
        opening.current = true;
        void send(`/api/host/parties/${party.party_id}/lobby`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: party.revision }),
        })
            .then(() => refresh())
            .catch(() => undefined);
    }, [party.game_session_state, party.party_id, party.revision, refresh]);

    async function choose(choice: Record<string, unknown>) {
        setBusy(true);
        setMessage("");
        const response = await send(`/api/host/parties/${party.party_id}/game`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(choice),
        });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
            setMessage(body.error ?? "Das hat nicht geklappt. Bitte noch einmal.");
            setBusy(false);
        } else if (choice.kind === "quizmaster") router.refresh();
        else if (choice.kind === "ehrung") {
            router.refresh();
            setBusy(false);
        } else router.push(body.url);
    }

    const tooMany = players.length > MAX_PLAYERS;
    // Says why a start button is grey.
    const missing = (needed: number) =>
        players.length < needed && (
            <p className="lobby-missing">
                {needed - players.length === 1 ? "Noch 1 Spieler nötig" : `Noch ${needed} Spieler nötig`}
            </p>
        );

    return (
        <main className="broadcast-shell duel-admin lobby-hub" lang="de">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host">
                    <span className="broadcast-mark">Q</span>
                    <span>Lobby {party.party_code}</span>
                </Link>
                <nav className="duel-nav">
                    <DisplayLink partyId={party.party_id} />
                    <button
                        className="back-link"
                        type="button"
                        disabled={busy}
                        onClick={() => void choose({ kind: "ehrung", show: !game.ceremony })}
                    >
                        <Trophy aria-hidden="true" /> {game.ceremony ? "Siegerehrung beenden" : "Siegerehrung zeigen"}
                    </button>
                    <Link className="back-link" href="/host">
                        Alle Lobbys
                    </Link>
                </nav>
            </header>
            <div className="duel-admin-body">
                {(message || error) && (
                    <p className="status-notice status-error" role="alert">
                        {message || error}
                    </p>
                )}
                <EveningStanding partyCode={party.party_code} />
                <div className="lobby-grid">
                    <section className="broadcast-panel duel-form lobby-join">
                        {joiningOpen ? <JoinQr partyCode={party.party_code} /> : <p>Der Beitritt ist geschlossen.</p>}
                        {party.game_session_state === "lobby" && (
                            <button
                                className="back-link"
                                type="button"
                                disabled={!canWrite}
                                onClick={() => void command({ action: "set-joining", joiningOpen: !joiningOpen })}
                            >
                                {joiningOpen ? "Beitritt schließen" : "Beitritt öffnen"}
                            </button>
                        )}
                        <h2>Spieler ({players.length})</h2>
                        <ul className="lobby-players" aria-label="Spieler in der Lobby">
                            {players.map((member) => (
                                <li key={member.member_id}>
                                    <span style={{ backgroundColor: member.color }} aria-hidden="true" />
                                    <strong>{member.nickname}</strong>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={!canWrite}
                                        aria-label={`Entfernen: ${member.nickname}`}
                                        onClick={() =>
                                            void command({
                                                action: "set-member-access",
                                                memberId: member.member_id,
                                                accessStatus: "removed",
                                            })
                                        }
                                    >
                                        <UserRoundX aria-hidden="true" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                        {roster
                            .filter((member) => member.access_status === "removed")
                            .map((member) => (
                                <button
                                    key={member.member_id}
                                    className="back-link"
                                    type="button"
                                    disabled={!canWrite}
                                    onClick={() =>
                                        void command({
                                            action: "set-member-access",
                                            memberId: member.member_id,
                                            accessStatus: "joined",
                                        })
                                    }
                                >
                                    {member.nickname} wieder reinlassen
                                </button>
                            ))}
                    </section>

                    <section className="lobby-games" aria-label="Spiele">
                        <article className="broadcast-panel duel-form">
                            <h2>Quizmaster</h2>
                            <p>Bildunterschriften schreiben und die beste wählen.</p>
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy}
                                onClick={() => void choose({ kind: "quizmaster" })}
                            >
                                Quizmaster wählen
                            </button>
                        </article>
                        <article className="broadcast-panel duel-form">
                            <h2>Duell um die Geld</h2>
                            <p>Schätzen und setzen. Du führst das Geld, alle schauen auf den Fernseher.</p>
                            <label>
                                Startgeld in €
                                <input type="number" min={1} value={money} onChange={(e) => setMoney(e.target.value)} />
                            </label>
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy || tooMany || players.length < 2}
                                onClick={() => void choose({ kind: "duell", startMoney: Number(money) })}
                            >
                                Duell starten
                            </button>
                            {missing(2)}
                            {game.duelGameId && (
                                <button
                                    className="back-link"
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void choose({ kind: "duell", resume: true })}
                                >
                                    Letztes Duell weiterspielen
                                </button>
                            )}
                        </article>
                        <article className="broadcast-panel duel-form">
                            <h2>Zeitauktion</h2>
                            <p>Wer den Buzzer am längsten hält, gewinnt die Runde.</p>
                            <div className="duel-form-row">
                                <label>
                                    Runden
                                    <input
                                        type="number"
                                        min={1}
                                        value={rounds}
                                        onChange={(e) => setRounds(e.target.value)}
                                    />
                                </label>
                                <label>
                                    Minuten
                                    <input
                                        type="number"
                                        min={1}
                                        value={minutes}
                                        onChange={(e) => setMinutes(e.target.value)}
                                    />
                                </label>
                            </div>
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy || tooMany || players.length < 1}
                                onClick={() =>
                                    void choose({ kind: "zeit", rounds: Number(rounds), minutes: Number(minutes) })
                                }
                            >
                                Zeitauktion starten
                            </button>
                            {missing(1)}
                            {game.timeGameId && (
                                <button
                                    className="back-link"
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void choose({ kind: "zeit", resume: true })}
                                >
                                    Letzte Zeitauktion weiterspielen
                                </button>
                            )}
                        </article>
                        <article className="broadcast-panel duel-form">
                            <h2>Heiße Leitung</h2>
                            <p>Begriffe unter Geldscheinen erraten. Wer durchkommt, darf antworten.</p>
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy || tooMany || players.length < 1}
                                onClick={() => void choose({ kind: "leitung" })}
                            >
                                Leitung öffnen
                            </button>
                            {missing(1)}
                            {game.callGameId && (
                                <button
                                    className="back-link"
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void choose({ kind: "leitung", resume: true })}
                                >
                                    Letzte Leitung weiterspielen
                                </button>
                            )}
                            <Link className="back-link" href="/host/leitung">
                                Themen verwalten
                            </Link>
                        </article>
                        <article className="broadcast-panel duel-form">
                            <h2>Unter dem Hammer</h2>
                            <p>Auf Gegenstände bieten, deren wahren Wert keiner kennt.</p>
                            <label>
                                Startgeld in €
                                <input
                                    type="number"
                                    min={1}
                                    value={budget}
                                    onChange={(e) => setBudget(e.target.value)}
                                />
                            </label>
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy || tooMany || players.length < 1}
                                onClick={() => void choose({ kind: "hammer", startMoney: Number(budget) })}
                            >
                                Auktion eröffnen
                            </button>
                            {missing(1)}
                            {game.hammerGameId && (
                                <button
                                    className="back-link"
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void choose({ kind: "hammer", resume: true })}
                                >
                                    Letzte Auktion weiterspielen
                                </button>
                            )}
                            <Link className="back-link" href="/host/hammer">
                                Gegenstände verwalten
                            </Link>
                        </article>
                        <article className="broadcast-panel duel-form">
                            <h2>Rangelei</h2>
                            <p>Reihum in eine Rangliste einsortieren. Daneben kostet ein Leben.</p>
                            <label>
                                Leben pro Person
                                <input
                                    type="number"
                                    min={1}
                                    max={9}
                                    value={lives}
                                    onChange={(e) => setLives(e.target.value)}
                                />
                            </label>
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy || tooMany || players.length < 1}
                                onClick={() => void choose({ kind: "rangelei", lives: Number(lives) })}
                            >
                                Rangelei starten
                            </button>
                            {missing(1)}
                            {game.rankGameId && (
                                <button
                                    className="back-link"
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void choose({ kind: "rangelei", resume: true })}
                                >
                                    Letzte Rangelei weiterspielen
                                </button>
                            )}
                            <Link className="back-link" href="/host/rangelei">
                                Listen verwalten
                            </Link>
                        </article>
                        <article className="broadcast-panel duel-form">
                            <h2>Wall Go</h2>
                            <p>
                                Figur ziehen, Mauer bauen, das größte Gebiet gewinnt. 2 bis 4 spielen am Handy, weitere
                                schauen zu.
                            </p>
                            <label>
                                Mauer einreißen
                                <select
                                    value={breaks}
                                    onChange={(e) =>
                                        setBreaks(BREAK_CHOICES.find((c) => String(c.value) === e.target.value)!.value)
                                    }
                                >
                                    {BREAK_CHOICES.map((choice) => (
                                        <option key={choice.value} value={choice.value}>
                                            {choice.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy || tooMany || players.length < 2}
                                onClick={() => void choose({ kind: "wall", breaks })}
                            >
                                Wall Go starten
                            </button>
                            {missing(2)}
                            {game.wallGameId && (
                                <button
                                    className="back-link"
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void choose({ kind: "wall", resume: true })}
                                >
                                    Letztes Wall Go weiterspielen
                                </button>
                            )}
                        </article>
                        {tooMany && (
                            <p role="status">
                                Alle Spiele außer Quizmaster gehen mit höchstens {MAX_PLAYERS} Spielern.
                            </p>
                        )}
                    </section>
                </div>
            </div>
        </main>
    );
}
