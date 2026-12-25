import { Pause, Play } from "lucide-react";
import { CaptioningStep } from "./captioning-step";
import { FinishedStep } from "./finished-step";
import { RevealStep } from "./reveal-step";
import type { HostParty } from "./use-host-party";
import { VotingStep } from "./voting-step";

function PauseButton({ host }: { host: HostParty }) {
    const { rounds, busy, canWrite, roundCommand } = host;
    const activeRound = rounds.find((round) => round.state === "active");
    const running = Boolean(activeRound?.captioning_deadline || activeRound?.turn_deadline);

    return (
        <button
            className="broadcast-action"
            type="button"
            disabled={busy || !canWrite}
            onClick={() => void roundCommand({ paused: running }, "session/pause")}
        >
            {running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{" "}
            {running ? "Zeit anhalten" : "Zeit weiterlaufen"}
        </button>
    );
}

// The panel that always shows what the Host does next, whatever the phase.
export function NextStepPanel({ host }: { host: HostParty }) {
    const { party, roster, rounds, busy, canWrite, joinedPlayerCount, cancelled, roundCommand, lifecycleCommand } =
        host;
    const live = party.game_session_state === "live";
    const inPhase = (...phases: string[]) => live && rounds.some((round) => phases.includes(round.phase ?? ""));

    return (
        <div className="broadcast-panel setup-panel live-panel">
            <span className="rail-label">Nächster Schritt</span>
            {cancelled && (
                <p className="status-notice" role="status">
                    Niemand hat etwas geschickt, die Runde ist ausgefallen.
                </p>
            )}
            {party.game_session_state === "lobby" &&
                roster.some((member) => member.access_status === "joined" && !member.ready) && (
                    <p className="missing-captions">
                        Noch nicht bereit:{" "}
                        {roster
                            .filter((member) => member.access_status === "joined" && !member.ready)
                            .map((member) => member.nickname)
                            .join(", ")}
                    </p>
                )}
            {party.game_session_state === "lobby" &&
                (joinedPlayerCount === 0 || !rounds.some((round) => round.state === "pending")) && (
                    <p>
                        {joinedPlayerCount === 0
                            ? "Warte auf Spieler."
                            : "Füge unten aus den Bildern eine Runde hinzu."}
                    </p>
                )}
            {party.game_session_state === "lobby" && (
                <button
                    className="broadcast-action"
                    type="button"
                    disabled={
                        busy ||
                        !canWrite ||
                        joinedPlayerCount === 0 ||
                        roster.some((member) => member.access_status === "joined" && !member.ready) ||
                        !rounds.some((round) => round.state === "pending")
                    }
                    onClick={() => void roundCommand({}, "session/start")}
                >
                    Schreiben starten
                </button>
            )}
            {live &&
                rounds.some(
                    (round) => round.state === "active" && (round.phase === "captioning" || round.phase === "voting"),
                ) && <PauseButton host={host} />}
            {inPhase("captioning") && <CaptioningStep host={host} />}
            {inPhase("voting") && <VotingStep host={host} />}
            {inPhase("revealing", "results") && <RevealStep host={host} />}
            {live && !rounds.some((round) => round.state === "active") && (
                <div className="round-lifecycle-actions">
                    {rounds.some((round) => round.awaiting_reveal) && (
                        <button
                            className="broadcast-action"
                            type="button"
                            disabled={busy || !canWrite}
                            onClick={() => void roundCommand({ action: "start-reveal" }, "results")}
                        >
                            Aufdecken starten
                        </button>
                    )}
                    {!rounds.some((round) => round.awaiting_reveal) &&
                        rounds.some((round) => round.state === "pending") && (
                            <button
                                className="broadcast-action"
                                type="button"
                                disabled={busy || !canWrite}
                                onClick={() => void roundCommand({}, "session/start-next")}
                            >
                                Nächste Runde starten
                            </button>
                        )}
                    <button
                        className="broadcast-action"
                        type="button"
                        disabled={busy || !canWrite}
                        onClick={() => void lifecycleCommand({ action: "finish" })}
                    >
                        Spiel beenden
                    </button>
                </div>
            )}
            {party.game_session_state === "finished" && <FinishedStep host={host} />}
        </div>
    );
}
