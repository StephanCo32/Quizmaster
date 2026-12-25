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
                    <span>Aktuelles Spiel</span>
                    <h2>
                        {party.game_session_state === "live"
                            ? "Läuft"
                            : party.game_session_state === "lobby"
                              ? "Lobby"
                              : party.game_session_state === "finished"
                                ? "Beendet"
                                : "Vorbereitung"}
                    </h2>
                </div>
            </div>
            <p>
                {party.game_session_state === "setup"
                    ? "Die Lobby ist bereit."
                    : party.game_session_state === "lobby"
                      ? "Alle können jetzt mit dem Handy beitreten. Für den Fernseher „Anzeige öffnen“ drücken oder dort /display aufrufen."
                      : party.game_session_state === "live"
                        ? "Das Spiel läuft."
                        : "Das Spiel ist vorbei."}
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
                        {joiningOpen ? "Beitritt schließen" : "Beitritt öffnen"}
                    </button>
                )}
                <button
                    className="back-link"
                    type="button"
                    disabled={!canWrite}
                    onClick={() => void openDisplay()}
                    title="Öffnet den Fernseher-Bildschirm in einem neuen Tab. Ein anderes Gerät wird dabei getrennt."
                >
                    <MonitorUp aria-hidden="true" /> Anzeige öffnen
                </button>
                <button
                    className="back-link"
                    type="button"
                    disabled={busy || !canWrite}
                    onClick={() => void rotateCode()}
                >
                    <KeyRound aria-hidden="true" /> Neuer Lobby-Code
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
