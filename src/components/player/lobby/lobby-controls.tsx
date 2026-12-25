import { Check, Pencil } from "lucide-react";
import type { PlayerLobbyState } from "./use-player-lobby";

export function LobbyControls({ lobby }: { lobby: PlayerLobbyState }) {
    const { member, nickname, setNickname, busy, canWrite, command } = lobby;

    return (
        <>
            <button
                className="broadcast-action ready-toggle"
                type="button"
                disabled={busy || !canWrite}
                onClick={() => command({ ready: !member.ready })}
            >
                <Check aria-hidden="true" /> {member.ready ? "Doch nicht bereit" : "Ich bin bereit"}
            </button>
            <form
                className="broadcast-panel nickname-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    void command({ nickname });
                }}
            >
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
                <button
                    className="icon-button"
                    type="submit"
                    disabled={busy || !canWrite}
                    title="Namen ändern"
                    aria-label="Namen ändern"
                >
                    <Pencil aria-hidden="true" />
                </button>
            </form>
        </>
    );
}
