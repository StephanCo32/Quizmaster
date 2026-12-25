"use client";

import { Radio, RefreshCw, WifiOff } from "lucide-react";
import { CaptionForm } from "./lobby/caption-form";
import { LobbyControls } from "./lobby/lobby-controls";
import { PlayerRoster } from "./lobby/player-roster";
import { usePlayerLobby, type PlayerLobbyProps } from "./lobby/use-player-lobby";
import { VotingPanel } from "./lobby/voting-panel";

export function PlayerLobby(props: PlayerLobbyProps) {
    const lobby = usePlayerLobby(props);
    const {
        roster,
        member,
        activeRound,
        candidates,
        removed,
        error,
        setError,
        connectionState,
        secondsRemaining,
        cancelled,
        refresh,
    } = lobby;
    const { partyCode } = props;

    if (!member)
        return (
            <main className="broadcast-shell state-screen">
                <section className="state-block">
                    <h1>Spieler nicht gefunden</h1>
                    <p>Tritt der Lobby noch einmal bei.</p>
                </section>
            </main>
        );
    if (removed)
        return (
            <main className="broadcast-shell state-screen">
                <section className="state-block" role="status">
                    <h1>Du bist nicht mehr in der Lobby</h1>
                    <p>Bitte den Host, dich wieder reinzulassen. Diese Seite kommt von selbst zurück.</p>
                    <button
                        className="broadcast-action"
                        type="button"
                        onClick={() => void refresh().catch(() => undefined)}
                    >
                        Noch einmal versuchen
                    </button>
                </section>
            </main>
        );
    const inLobby = member.session_state === "lobby" && !activeRound;
    const paused =
        activeRound !== null &&
        (activeRound.paused_remaining_seconds !== null || activeRound.turn_paused_remaining_seconds !== null);
    const hasVoted = candidates[0]?.has_voted ?? false;
    // Points are booked with the last ballot; keep them secret until the Host has revealed everything.
    const secret = activeRound?.phase === "revealing";
    const heading =
        activeRound?.phase === "captioning"
            ? "Schreib eine Bildunterschrift"
            : activeRound?.phase === "voting"
              ? activeRound.is_my_turn && !hasVoted
                  ? "Du bist dran!"
                  : hasVoted
                    ? "Stimme ist drin"
                    : "Warte, bis du dran bist"
              : activeRound
                ? "Schau auf den Fernseher"
                : member.session_state === "finished"
                  ? "Spiel vorbei"
                  : member.session_state === "live"
                    ? cancelled
                        ? "Runde ausgefallen"
                        : "Gleich geht es weiter"
                    : member.ready
                      ? "Du bist bereit"
                      : "Mach dich bereit";

    return (
        <main className="broadcast-shell">
            <header className="broadcast-header">
                <span className="broadcast-brand">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </span>
                <span className="signal-chip">
                    <Radio size={16} /> {partyCode}
                </span>
            </header>
            <div className="dashboard-grid">
                <section className="dashboard-stage player-stage">
                    <div className="player-identity">
                        <span
                            className="player-color"
                            style={{ backgroundColor: member.color }}
                            aria-label="Deine Spielerfarbe"
                        />
                        <strong>{member.nickname}</strong>
                        {!secret && (
                            <span key={member.score} className="player-score">
                                {member.score} {member.score === 1 ? "Punkt" : "Punkte"}
                            </span>
                        )}
                    </div>
                    <div className="player-headline">
                        <h1 key={heading}>{heading}</h1>
                        {secondsRemaining !== null && (
                            <p
                                key={secondsRemaining <= 5 && !paused ? secondsRemaining : "calm"}
                                className={
                                    secondsRemaining <= 5 && !paused
                                        ? "round-countdown round-countdown-low"
                                        : "round-countdown"
                                }
                            >
                                {paused ? "Pause · " : ""}
                                {secondsRemaining} s
                            </p>
                        )}
                    </div>
                    {connectionState !== "connected" && (
                        <div className="status-notice status-error" role="status">
                            <WifiOff aria-hidden="true" />{" "}
                            {connectionState === "reconnecting"
                                ? "Verbindung wird wiederhergestellt …"
                                : connectionState === "connecting"
                                  ? "Verbinden …"
                                  : "Keine Verbindung. Lade neu, wenn das so bleibt."}
                        </div>
                    )}
                    {error && (
                        <div className="status-notice status-error" role="alert">
                            {error}
                        </div>
                    )}
                    {cancelled && (
                        <p className="status-notice" role="status">
                            Niemand hat etwas geschickt, die Runde wurde übersprungen.
                        </p>
                    )}
                    {activeRound?.phase === "captioning" && <CaptionForm lobby={lobby} />}
                    {activeRound?.phase === "voting" && <VotingPanel lobby={lobby} />}
                    {member.session_state === "finished" && (
                        <section className="broadcast-panel">
                            <p>Die Punkte stehen fest. Wenn der Host weiterspielt, folgt diese Seite von selbst.</p>
                        </section>
                    )}
                    {inLobby && <LobbyControls lobby={lobby} />}
                    <button
                        className="back-link refresh-button"
                        type="button"
                        onClick={() => void refresh().catch(() => setError("Neu laden hat nicht geklappt."))}
                    >
                        <RefreshCw size={18} /> Neu laden
                    </button>
                </section>
                <PlayerRoster roster={roster} inLobby={inLobby} secret={secret} />
            </div>
        </main>
    );
}
