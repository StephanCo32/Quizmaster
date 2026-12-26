"use client";

import { Pencil, UserRoundCheck, UserRoundX } from "lucide-react";
import { useState } from "react";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { MAX_MONEY, type HostAction, type HostView, type Settings } from "@/lib/hammer/game";
import { euro } from "./parts";

type Player = HostView["players"][number];

// Who has how much, seen by the Host only, and how the game is set.
export function AccountsPanel(props: {
    players: Player[];
    sold: HostView["sold"];
    settings: Settings;
    act: (action: HostAction) => Promise<void>;
}) {
    const { players, sold, settings, act } = props;
    const [editing, setEditing] = useState<Player | null>(null);
    return (
        <section className="broadcast-panel duel-form">
            <h2>Konten (nur du siehst das)</h2>
            <table className="ham-accounts">
                <tbody>
                    {players.map((player) => {
                        const goods = sold.filter((sale) => sale.playerId === player.id).length;
                        return (
                            <tr key={player.id} className={player.out ? "out" : undefined}>
                                <th scope="row">{player.name}</th>
                                <td>{goods === 1 ? "1 Stück" : `${goods} Stücke`}</td>
                                <td>{euro(player.money)}</td>
                                <td>
                                    <span>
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
                                    </span>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
            <SettingsForm
                key={JSON.stringify(settings)}
                settings={settings}
                onSave={(settings) => void act({ type: "settings", settings })}
            />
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
        </section>
    );
}

function SettingsForm({ settings, onSave }: { settings: Settings; onSave: (settings: Settings) => void }) {
    const [money, setMoney] = useState(String(settings.startMoney));
    const [seconds, setSeconds] = useState(String(settings.seconds));
    const [step, setStep] = useState(String(settings.step));
    const [repeat, setRepeat] = useState(settings.repeat);
    return (
        <details className="ham-settings">
            <summary>Einstellungen</summary>
            <form
                className="duel-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    onSave({ startMoney: Number(money), seconds: Number(seconds), step: Number(step), repeat });
                }}
            >
                <div className="duel-form-row">
                    <label>
                        Startgeld in €
                        <input
                            required
                            type="number"
                            min={1}
                            max={MAX_MONEY}
                            value={money}
                            onChange={(event) => setMoney(event.target.value)}
                        />
                    </label>
                    <label>
                        Countdown in s
                        <input
                            required
                            type="number"
                            min={3}
                            max={120}
                            value={seconds}
                            onChange={(event) => setSeconds(event.target.value)}
                        />
                    </label>
                    <label>
                        Kleinster Schritt in €
                        <input
                            required
                            type="number"
                            min={1}
                            max={100000}
                            value={step}
                            onChange={(event) => setStep(event.target.value)}
                        />
                    </label>
                </div>
                <label className="duel-check">
                    <input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} />
                    Früher versteigerte Gegenstände dürfen wieder drankommen
                </label>
                <button className="back-link" type="submit">
                    Einstellungen speichern
                </button>
            </form>
        </details>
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
                        max={MAX_MONEY}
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
