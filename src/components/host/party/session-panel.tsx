import { KeyRound, MonitorUp, SlidersHorizontal } from "lucide-react";
import { OpenLobbyButton } from "@/components/host/open-lobby-button";
import { JoinQr } from "@/components/ui/join-qr";
import type { HostParty } from "./use-host-party";

export function SessionPanel({ host }: { host: HostParty }) {
    const { party, joiningOpen, canWrite, busy, error, refresh, command, openDisplay, rotateCode } = host;

    return (
        <div className="broadcast-panel setup-panel session-panel">
            <div className="panel-heading">
                <SlidersHorizontal aria-hidden="true" />
                <div>
                    <span>Current Game session</span>
                    <h2>
                        {party.game_session_state === "live"
                            ? "Live"
                            : party.game_session_state === "lobby"
                              ? "Lobby"
                              : party.game_session_state === "finished"
                                ? "Finished"
                                : "Setup"}
                    </h2>
                </div>
            </div>
            <p>
                {party.game_session_state === "setup"
                    ? "This Party is ready for players to enter."
                    : party.game_session_state === "lobby"
                      ? "Players can now join this Lobby from their phones. For the shared screen, press Open display, or open /display on the TV."
                      : party.game_session_state === "live"
                        ? "The game is running."
                        : "The game is over."}
            </p>
            {party.game_session_state === "lobby" && joiningOpen && <JoinQr partyCode={party.party_code} />}
            <div className="session-actions">
                {party.game_session_state === "setup" && (
                    <OpenLobbyButton
                        partyId={party.party_id}
                        expectedRevision={party.revision}
                        disabled={!canWrite}
                        onOpened={refresh}
                    />
                )}
                {party.game_session_state === "lobby" && (
                    <button
                        className="broadcast-action"
                        type="button"
                        disabled={busy || !canWrite}
                        onClick={() => void command({ action: "set-joining", joiningOpen: !joiningOpen })}
                    >
                        {joiningOpen ? "Close joining" : "Open joining"}
                    </button>
                )}
                <button
                    className="back-link"
                    type="button"
                    disabled={!canWrite}
                    onClick={() => void openDisplay()}
                    title="Opens the shared screen in a new tab. A display on another device is disconnected."
                >
                    <MonitorUp aria-hidden="true" /> Open display
                </button>
                <button
                    className="back-link"
                    type="button"
                    disabled={busy || !canWrite}
                    onClick={() => void rotateCode()}
                >
                    <KeyRound aria-hidden="true" /> Rotate Party code
                </button>
            </div>
            {error && (
                <div className="status-notice status-error" role="alert">
                    {error}
                </div>
            )}
        </div>
    );
}
