"use client";

import { useState } from "react";
import { amountToCall, formatMoney, highestStake, isOut, type DuelAction, type DuelPlayer } from "@/lib/duel/game";

const CHIPS = [10, 50, 100, 500];

type Props = { players: DuelPlayer[]; pot: number; act: (action: DuelAction) => void; correctMoney: (player: DuelPlayer) => void };

export function MoneyBoard({ players, pot, act, correctMoney }: Props) {
    const [ante, setAnte] = useState("10");
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    const [winners, setWinners] = useState<string[]>([]);
    const highest = highestStake(players);
    const contenders = players.filter((player) => !player.folded && !isOut(player));
    // With everyone else gone there is nothing to choose.
    const chosen = contenders.length === 1 ? [contenders[0]] : contenders.filter((player) => winners.includes(player.id));

    function award() {
        act({ type: "award-pot", winnerIds: chosen.map((player) => player.id) });
        setWinners([]);
    }

    function betCustom(event: React.FormEvent, player: DuelPlayer) {
        event.preventDefault();
        const amount = Math.floor(Number(amounts[player.id]));
        if (!(amount > 0)) return;
        act({ type: "bet", playerId: player.id, amount });
        setAmounts((current) => ({ ...current, [player.id]: "" }));
    }

    return (
        <section className="broadcast-panel duel-form duel-board">
            <div className="duel-title-row">
                <p className="duel-board-pot">Topf <strong>{formatMoney(pot)}</strong>{highest > 0 && <span>Höchster Einsatz {formatMoney(highest)}</span>}</p>
                <div className="duel-ante">
                    <label>Grundeinsatz<input type="number" min={1} inputMode="numeric" value={ante} onChange={(event) => setAnte(event.target.value)} /></label>
                    <button className="back-link" type="button" disabled={!(Number(ante) >= 1)} onClick={() => act({ type: "ante", amount: Math.floor(Number(ante)) })}>Von allen einziehen</button>
                    {pot > 0 && <button className="back-link" type="button" onClick={() => act({ type: "refund" })}>Einsätze zurück</button>}
                </div>
            </div>

            <ul className="duel-tiles">
                {players.map((player) => {
                    const out = isOut(player);
                    const toCall = amountToCall(players, player);
                    const allIn = player.money === 0 && player.stake > 0;
                    const bet = (amount: number) => act({ type: "bet", playerId: player.id, amount });
                    return (
                        <li key={player.id} aria-label={player.name} className={out || player.folded ? "duel-tile duel-tile-off" : "duel-tile"} style={{ borderTopColor: player.color }}>
                            <div className="duel-tile-head">
                                <strong>{player.name}</strong>
                                <button className="duel-money-button" type="button" title="Kontostand korrigieren" onClick={() => correctMoney(player)}>{formatMoney(player.money)}</button>
                            </div>
                            <p className="duel-tile-stake">
                                <span>{out ? "Ausgeschieden" : player.folded ? "Aufgegeben" : allIn ? "All-in" : "Einsatz"}</span>
                                <b>{formatMoney(player.stake)}</b>
                            </p>
                            {out ? null : allIn && !player.folded ? (
                                <p className="duel-tile-note">Alles gesetzt, wartet auf das Ergebnis.</p>
                            ) : player.folded ? (
                                <button className="back-link duel-wide" type="button" onClick={() => act({ type: "fold", playerId: player.id, folded: false })}>Doch dabei</button>
                            ) : (
                                <>
                                    <button className="broadcast-action duel-wide" type="button" disabled={toCall === 0} onClick={() => bet(toCall)}>
                                        {toCall === 0 ? (highest > 0 ? "Ist mitgegangen ✓" : "Mitgehen") : toCall === player.money ? `All-in mit ${formatMoney(toCall)}` : `Mitgehen ${formatMoney(toCall)}`}
                                    </button>
                                    <div className="duel-chips">
                                        {CHIPS.map((chip) => <button className="back-link" type="button" key={chip} disabled={chip > player.money} onClick={() => bet(chip)}>+{chip}</button>)}
                                    </div>
                                    <form className="duel-custom" onSubmit={(event) => betCustom(event, player)}>
                                        <input aria-label={`Betrag ${player.name}`} type="number" min={1} inputMode="numeric" placeholder="Betrag" value={amounts[player.id] ?? ""} onChange={(event) => setAmounts({ ...amounts, [player.id]: event.target.value })} />
                                        <button className="back-link" type="submit" disabled={player.money === 0 || !amounts[player.id]}>Setzen</button>
                                        <button className="back-link" type="button" disabled={player.money === 0} onClick={() => bet(player.money)}>All-in</button>
                                    </form>
                                    <button className="back-link duel-wide duel-fold" type="button" onClick={() => act({ type: "fold", playerId: player.id, folded: true })}>Aufgeben</button>
                                </>
                            )}
                        </li>
                    );
                })}
            </ul>

            {pot > 0 && (
                <div className="duel-payout">
                    <h2>{contenders.length === 1 ? "Alle anderen sind raus" : "Wer gewinnt den Topf?"}</h2>
                    {contenders.length > 1 && (
                        <div className="duel-buttons">
                            {contenders.map((player) => <button className="back-link duel-winner" type="button" key={player.id} aria-pressed={winners.includes(player.id)} style={{ borderColor: player.color }} onClick={() => setWinners(winners.includes(player.id) ? winners.filter((id) => id !== player.id) : [...winners, player.id])}>{player.name}</button>)}
                        </div>
                    )}
                    <button className="broadcast-action" type="button" disabled={chosen.length === 0} onClick={award}>
                        {chosen.length === 0 ? "Erst Gewinner antippen" : chosen.length === 1 ? `${formatMoney(pot)} an ${chosen[0].name}` : `${formatMoney(pot)} auf ${chosen.length} teilen`}
                    </button>
                </div>
            )}
        </section>
    );
}
