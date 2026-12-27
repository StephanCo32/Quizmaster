"use client";

import { Minus, Plus, UserRoundCheck, UserRoundX } from "lucide-react";
import type { HostAction, HostView } from "@/lib/rangelei/game";
import { Lives } from "./parts";

export function PlayersPanel(props: { players: HostView["players"]; act: (action: HostAction) => Promise<void> }) {
    const { players, act } = props;
    return (
        <section className="broadcast-panel duel-form">
            <h2>Leben</h2>
            <table className="rank-players">
                <tbody>
                    {players.map((player) => (
                        <tr key={player.id} className={player.out ? "out" : undefined}>
                            <th scope="row">{player.name}</th>
                            <td>
                                <Lives lives={player.lives} />
                            </td>
                            <td>
                                <span>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={player.lives === 0}
                                        aria-label={`Ein Leben weniger: ${player.name}`}
                                        onClick={() =>
                                            void act({ type: "lives", playerId: player.id, lives: player.lives - 1 })
                                        }
                                    >
                                        <Minus aria-hidden="true" />
                                    </button>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={player.lives >= 9}
                                        aria-label={`Ein Leben mehr: ${player.name}`}
                                        onClick={() =>
                                            void act({ type: "lives", playerId: player.id, lives: player.lives + 1 })
                                        }
                                    >
                                        <Plus aria-hidden="true" />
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
                    ))}
                </tbody>
            </table>
        </section>
    );
}
