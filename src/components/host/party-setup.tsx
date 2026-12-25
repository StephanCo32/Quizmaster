"use client";

import { ArrowLeft, Radio, WifiOff } from "lucide-react";
import Link from "next/link";
import { ChangeGame } from "@/components/party-game/change-game";
import { LobbyHub } from "@/components/party-game/lobby-hub";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { PartyGame } from "@/lib/party-game/types";
import { NextStepPanel } from "./party/next-step-panel";
import { RosterRail } from "./party/roster-rail";
import { RoundEditDialog } from "./party/round-edit-dialog";
import { RoundsPanel } from "./party/rounds-panel";
import { SessionPanel } from "./party/session-panel";
import { useHostParty, type HostPartyProps } from "./party/use-host-party";

export function PartySetup({ game, ...props }: HostPartyProps & { game?: PartyGame }) {
    const host = useHostParty(props);
    const { party, busy, confirmation, setConfirmation, connectionState, lifecycleCommand } = host;
    const sessionPanel = <SessionPanel host={host} />;
    // A Party that is already playing Quizmaster stays there; otherwise the Lobby asks which game.
    const started = party.game_session_state === "live" || party.game_session_state === "finished";
    if (game && game.kind !== "quizmaster" && !(game.kind === null && started))
        return <LobbyHub host={host} game={game} />;

    return (
        <main className="broadcast-shell">
            {confirmation && (
                <ConfirmDialog
                    title={confirmation.title}
                    message={confirmation.message}
                    confirmLabel={confirmation.confirmLabel}
                    onClose={() => setConfirmation(null)}
                    onConfirm={() => {
                        const confirm = confirmation.onConfirm;
                        setConfirmation(null);
                        confirm();
                    }}
                />
            )}
            <RoundEditDialog host={host} />
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </Link>
                <span className="signal-chip">
                    <Radio size={16} /> Host control
                </span>
            </header>
            <div className="dashboard-grid">
                <section className="dashboard-stage setup-stage">
                    <Link className="back-link" href="/host">
                        <ArrowLeft size={18} /> All Parties
                    </Link>
                    {game && <ChangeGame partyId={party.party_id} label="Change game" />}
                    <p className="broadcast-kicker">Party control</p>
                    <div className="party-code-header">
                        <h1>{party.party_code}</h1>
                        {party.game_session_state !== "finished" && (
                            <button
                                className="back-link"
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                    setConfirmation({
                                        title: "Close Party",
                                        message: "Close this Party now? Any active round will end immediately.",
                                        confirmLabel: "Close Party",
                                        onConfirm: () => void lifecycleCommand({ action: "close" }),
                                    })
                                }
                            >
                                Close Party
                            </button>
                        )}
                    </div>
                    {connectionState !== "connected" && (
                        <div className="status-notice status-error" role="status">
                            <WifiOff aria-hidden="true" />{" "}
                            {connectionState === "reconnecting"
                                ? "Reconnecting and refreshing the committed Lobby..."
                                : connectionState === "connecting"
                                  ? "Connecting to the Lobby; Host writes are paused."
                                  : "Disconnected. Showing the last committed Lobby; Host writes are paused."}
                        </div>
                    )}
                    {/* While the game runs, the next step is what the Host needs: it goes first. */}
                    {party.game_session_state !== "live" && sessionPanel}
                    {party.game_session_state !== "setup" && <NextStepPanel host={host} />}
                    {party.game_session_state === "live" && sessionPanel}
                    <RoundsPanel host={host} />
                </section>
                <RosterRail host={host} />
            </div>
        </main>
    );
}
