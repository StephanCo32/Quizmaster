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
                    <h1>Player not found</h1>
                    <p>Join this Party again to establish your Browser identity.</p>
                </section>
            </main>
        );
    if (removed)
        return (
            <main className="broadcast-shell state-screen">
                <section className="state-block" role="status">
                    <h1>You are out of this Party</h1>
                    <p>Ask the Host to let you back in. This screen comes back by itself.</p>
                    <button
                        className="broadcast-action"
                        type="button"
                        onClick={() => void refresh().catch(() => undefined)}
                    >
                        Try again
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
            ? "Write a caption"
            : activeRound?.phase === "voting"
              ? activeRound.is_my_turn && !hasVoted
                  ? "Your turn!"
                  : hasVoted
                    ? "Vote is in"
                    : "Waiting for your turn"
              : activeRound
                ? "Look at the screen"
                : member.session_state === "finished"
                  ? "Game over"
                  : member.session_state === "live"
                    ? cancelled
                        ? "Round cancelled"
                        : "Next round soon"
                    : member.ready
                      ? "You are ready"
                      : "Ready up";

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
                            aria-label="Your assigned Player color"
                        />
                        <strong>{member.nickname}</strong>
                        {!secret && (
                            <span key={member.score} className="player-score">
                                {member.score} {member.score === 1 ? "point" : "points"}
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
                                {paused ? "Paused · " : ""}
                                {secondsRemaining}s
                            </p>
                        )}
                    </div>
                    {connectionState !== "connected" && (
                        <div className="status-notice status-error" role="status">
                            <WifiOff aria-hidden="true" />{" "}
                            {connectionState === "reconnecting"
                                ? "Reconnecting..."
                                : connectionState === "connecting"
                                  ? "Connecting..."
                                  : "Disconnected. Reload if this stays."}
                        </div>
                    )}
                    {error && (
                        <div className="status-notice status-error" role="alert">
                            {error}
                        </div>
                    )}
                    {cancelled && (
                        <p className="status-notice" role="status">
                            Nobody sent a caption, so this round was skipped.
                        </p>
                    )}
                    {activeRound?.phase === "captioning" && <CaptionForm lobby={lobby} />}
                    {activeRound?.phase === "voting" && <VotingPanel lobby={lobby} />}
                    {member.session_state === "finished" && (
                        <section className="broadcast-panel">
                            <p>Scores are settled. If the Host starts another round, this screen follows.</p>
                        </section>
                    )}
                    {inLobby && <LobbyControls lobby={lobby} />}
                    <button
                        className="back-link refresh-button"
                        type="button"
                        onClick={() => void refresh().catch(() => setError("Could not refresh."))}
                    >
                        <RefreshCw size={18} /> Refresh
                    </button>
                </section>
                <PlayerRoster roster={roster} inLobby={inLobby} secret={secret} />
            </div>
        </main>
    );
}
