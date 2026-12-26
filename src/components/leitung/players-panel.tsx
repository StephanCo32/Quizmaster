"use client";

import { Pencil, UserRoundCheck, UserRoundX } from "lucide-react";
import { useState, type ReactNode } from "react";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { MAX_LOCK_SECONDS, MAX_PLAYERS, type HostAction, type HostView, type Settings } from "@/lib/leitung/game";
import { SettingsForm } from "./settings-form";

type Player = HostView["players"][number];

// Who plays and how the game is set; `start` offers the next topic while one is still running.
export function PlayersPanel(props: {
    players: Player[];
    settings: Settings;
    act: (action: HostAction) => Promise<void>;
    start: ReactNode;
}) {
    const { players, settings, act, start } = props;
    const [editing, setEditing] = useState<Player | null>(null);
    return (
        <>
            <section className="broadcast-panel duel-form">
                <h2>
                    Spieler ({players.length}/{MAX_PLAYERS})
                </h2>
                <table className="hl-players">
                    <tbody>
                        {players.map((player) => (
                            <tr key={player.id} className={player.out ? "out" : undefined}>
                                <th scope="row">{player.name}</th>
                                <td>{player.money} €</td>
                                <td>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        aria-label={`Geld ändern: ${player.name}`}
                                        onClick={() => setEditing(player)}
                                    >
                                        <Pencil aria-hidden="true" />
                                    </button>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        aria-label={`${player.out ? "Wieder reinholen" : "Rausnehmen"}: ${player.name}`}
                                        title={player.out ? "Wieder reinholen" : "Rausnehmen"}
                                        onClick={() =>
                                            void act({ type: "set-out", playerId: player.id, out: !player.out })
                                        }
                                    >
                                        {player.out ? (
                                            <UserRoundCheck aria-hidden="true" />
                                        ) : (
                                            <UserRoundX aria-hidden="true" />
                                        )}
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
                <LockSlider
                    seconds={settings.lockSeconds}
                    onSave={(lockSeconds) => act({ type: "settings", settings: { ...settings, lockSeconds } })}
                />
                {start}
                <SettingsForm
                    key={JSON.stringify(settings)}
                    settings={settings}
                    onSave={(settings) => void act({ type: "settings", settings })}
                />
            </section>
            {editing && (
                <EditMoney
                    player={editing}
                    onClose={() => setEditing(null)}
                    onSave={(money) => {
                        void act({ type: "adjust", playerId: editing.id, money });
                        setEditing(null);
                    }}
                />
            )}
        </>
    );
}

// How long a wrong caller waits; saved as soon as the slider is let go.
function LockSlider({ seconds, onSave }: { seconds: number; onSave: (seconds: number) => Promise<void> }) {
    const [draft, setDraft] = useState<number | null>(null);
    const save = () => {
        if (draft !== null) void onSave(draft).then(() => setDraft(null));
    };
    return (
        <label className="hl-lock">
            Sperre nach „Falsch“: <strong>{draft ?? seconds} s</strong>
            <input
                type="range"
                min={0}
                max={MAX_LOCK_SECONDS}
                value={draft ?? seconds}
                onChange={(event) => setDraft(Number(event.target.value))}
                onPointerUp={save}
                onKeyUp={save}
                onBlur={save}
            />
        </label>
    );
}

function EditMoney(props: { player: Player; onClose: () => void; onSave: (money: number) => void }) {
    const [money, setMoney] = useState(String(props.player.money));
    return (
        <DialogFrame title={`${props.player.name} ändern`} onClose={props.onClose}>
            <form
                className="duel-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    props.onSave(Number(money));
                }}
            >
                <label>
                    Geld in €
                    <input
                        required
                        type="number"
                        min={0}
                        max={10_000_000}
                        value={money}
                        onChange={(event) => setMoney(event.target.value)}
                    />
                </label>
                <div className="dialog-actions">
                    <button className="back-link" type="button" onClick={props.onClose}>
                        Abbrechen
                    </button>
                    <button className="broadcast-action" type="submit">
                        Speichern
                    </button>
                </div>
            </form>
        </DialogFrame>
    );
}
