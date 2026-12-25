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
            {running ? "Pause timer" : "Resume timer"}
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
            <span className="rail-label">Next step</span>
            {cancelled && (
                <p className="status-notice" role="status">
                    Nobody sent a caption, so the round was cancelled.
                </p>
            )}
            {party.game_session_state === "lobby" &&
                roster.some((member) => member.access_status === "joined" && !member.ready) && (
                    <p className="missing-captions">
                        Not ready yet:{" "}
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
                            ? "Waiting for Players to join."
                            : "Add a round from the template catalog below."}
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
                    Start captioning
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
                            Start Reveal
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
                                Start next round
                            </button>
                        )}
                    <button
                        className="broadcast-action"
                        type="button"
                        disabled={busy || !canWrite}
                        onClick={() => void lifecycleCommand({ action: "finish" })}
                    >
                        Finish Game session
                    </button>
                </div>
            )}
            {party.game_session_state === "finished" && <FinishedStep host={host} />}
        </div>
    );
}
