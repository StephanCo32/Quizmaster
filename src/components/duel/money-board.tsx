"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";
import { ChipIcon } from "./settings";
import {
    amountToCall,
    chipsInPlay,
    closestIds,
    formatMoney,
    highestStake,
    isOut,
    potContenders,
    splitPot,
    type DuelAction,
    type DuelPlayer,
    type DuelRound,
} from "@/lib/duel/game";

type Props = {
    chips: number[];
    players: DuelPlayer[];
    pot: number;
    sidePot?: boolean;
    round: DuelRound | null;
    roundNumber: number;
    act: (action: DuelAction) => void;
    correctMoney: (player: DuelPlayer) => void;
};

export function MoneyBoard({ chips, players, pot, sidePot, round, roundNumber, act, correctMoney }: Props) {
    const [ante, setAnte] = useState("10");
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    // null: follow the written answers until the Host picks someone.
    const [picked, setWinners] = useState<string[] | null>(null);
    const highest = highestStake(players);
    const inPlay = chipsInPlay(chips);
    const contenders = potContenders(players, sidePot);
    const closest = round ? closestIds(contenders, round.answer) : [];
    const winners = picked ?? closest;
    // With everyone else gone there is nothing to choose.
    const chosen =
        contenders.length === 1 ? [contenders[0]] : contenders.filter((player) => winners.includes(player.id));

    // What the tap would do: someone all-in may only get a part.
    const payout =
        pot > 0 && chosen.length > 0
            ? splitPot(
                  players,
                  chosen.map((player) => player.id),
              )
            : null;
    const paid = payout
        ? chosen.reduce(
              (sum, player) => sum + payout.players.find((entry) => entry.id === player.id)!.money - player.money,
              0,
          )
        : 0;
    const rest = payout?.pot ?? 0;

    function award() {
        act({ type: "award-pot", winnerIds: chosen.map((player) => player.id) });
        setWinners(null);
    }

    function saveGuess(player: DuelPlayer, value: string) {
        if (value.trim() === (player.guess ?? "")) return;
        setWinners(null);
        act({ type: "set-guess", playerId: player.id, guess: value.trim() });
    }

    function betCustom(event: React.FormEvent, player: DuelPlayer) {
        event.preventDefault();
        const amount = Math.floor(Number(amounts[player.id]));
        if (!(amount > 0)) return;
        // One digit too many must not push everything in.
        if (
            amount > player.money &&
            !window.confirm(`${player.name} hat nur ${formatMoney(player.money)}. Alles setzen (All-in)?`)
        )
            return;
        act({ type: "bet", playerId: player.id, amount });
        setAmounts((current) => ({ ...current, [player.id]: "" }));
    }

    return (
        <section className="broadcast-panel duel-form duel-board">
            <div className="duel-title-row">
                <p className="duel-board-pot">
                    Topf <strong>{formatMoney(pot)}</strong>
                    {highest > 0 && <span>Höchster Einsatz {formatMoney(highest)}</span>}
                </p>
                <div className="duel-ante">
                    <label>
                        Grundeinsatz
                        <input
                            type="number"
                            min={1}
                            inputMode="numeric"
                            value={ante}
                            onChange={(event) => setAnte(event.target.value)}
                        />
                    </label>
                    <button
                        className="back-link"
                        type="button"
                        disabled={!(Number(ante) >= 1)}
                        onClick={(event) => {
                            if (event.detail < 2) act({ type: "ante", amount: Math.floor(Number(ante)) });
                        }}
                    >
                        Von allen einziehen
                    </button>
                    {/* Always there: appearing after the first tap would move a second one onto it. */}
                    <button
                        className="back-link"
                        type="button"
                        disabled={pot === 0}
                        onClick={() => {
                            setWinners(null);
                            act({ type: "refund" });
                        }}
                    >
                        Einsätze zurück
                    </button>
                </div>
            </div>

            <ul className="duel-tiles">
                {players.map((player) => {
                    const out = isOut(player);
                    const toCall = amountToCall(players, player);
                    const allIn = player.money === 0 && player.stake > 0;
                    const bet = (amount: number) => act({ type: "bet", playerId: player.id, amount });
                    return (
                        <li
                            key={player.id}
                            aria-label={player.name}
                            className={out || player.folded ? "duel-tile duel-tile-off" : "duel-tile"}
                            style={{ borderTopColor: player.color }}
                        >
                            <div className="duel-tile-head">
                                <strong>{player.name}</strong>
                                <button
                                    className="duel-money-button"
                                    type="button"
                                    title="Geld ändern"
                                    aria-label={`Geld ändern: ${player.name}, ${formatMoney(player.money)}`}
                                    onClick={() => correctMoney(player)}
                                >
                                    {formatMoney(player.money)}
                                    <Pencil aria-hidden="true" />
                                </button>
                            </div>
                            <div className="duel-tile-line">
                                <p className="duel-tile-stake">
                                    <span>
                                        {out
                                            ? "Ausgeschieden"
                                            : player.folded
                                              ? "Aufgegeben"
                                              : allIn
                                                ? "All-in"
                                                : "Einsatz"}
                                    </span>
                                    <b>{formatMoney(player.stake)}</b>
                                </p>
                                {round && !(out && !player.guess) && (
                                    <input
                                        className={
                                            closest.includes(player.id) ? "duel-guess duel-guess-closest" : "duel-guess"
                                        }
                                        key={`${roundNumber}:${player.guess ?? ""}`}
                                        aria-label={`Schätzung ${player.name}`}
                                        placeholder="Schätzung"
                                        maxLength={20}
                                        autoComplete="off"
                                        defaultValue={player.guess ?? ""}
                                        onBlur={(event) => saveGuess(player, event.target.value)}
                                        onKeyDown={(event) => {
                                            if (event.key === "Enter") event.currentTarget.blur();
                                        }}
                                    />
                                )}
                            </div>
                            {out ? (
                                <button
                                    className="broadcast-action duel-wide"
                                    type="button"
                                    onClick={() => correctMoney(player)}
                                >
                                    Wieder einsteigen
                                </button>
                            ) : allIn && !player.folded ? (
                                <p className="duel-tile-note">Alles gesetzt, wartet auf das Ergebnis.</p>
                            ) : player.folded ? (
                                <button
                                    className="back-link duel-wide"
                                    type="button"
                                    onClick={() => act({ type: "fold", playerId: player.id, folded: false })}
                                >
                                    Doch dabei
                                </button>
                            ) : (
                                <>
                                    <div className="duel-call">
                                        <button
                                            className="broadcast-action"
                                            type="button"
                                            disabled={toCall === 0}
                                            onClick={() => bet(toCall)}
                                        >
                                            {toCall === 0
                                                ? highest > 0
                                                    ? "Ist mitgegangen ✓"
                                                    : "Mitgehen"
                                                : toCall === player.money
                                                  ? `All-in mit ${formatMoney(toCall)}`
                                                  : `Mitgehen ${formatMoney(toCall)}`}
                                        </button>
                                        <button
                                            className="back-link duel-fold"
                                            type="button"
                                            onClick={() => act({ type: "fold", playerId: player.id, folded: true })}
                                        >
                                            Aufgeben
                                        </button>
                                    </div>
                                    <div className="duel-chips">
                                        {inPlay.map((chip) => (
                                            <button
                                                className="duel-chip-button"
                                                type="button"
                                                key={chip.name}
                                                aria-label={`+${chip.value}`}
                                                title={`${chip.name}: ${formatMoney(chip.value)}`}
                                                disabled={chip.value > player.money}
                                                onClick={() => bet(chip.value)}
                                            >
                                                <ChipIcon
                                                    fill={chip.fill}
                                                    ink={chip.ink}
                                                    edge={chip.edge}
                                                    label={chip.value >= 1000 ? `${chip.value / 1000}k` : chip.value}
                                                />
                                            </button>
                                        ))}
                                    </div>
                                    <form className="duel-custom" onSubmit={(event) => betCustom(event, player)}>
                                        <input
                                            aria-label={`Betrag ${player.name}`}
                                            type="number"
                                            min={1}
                                            inputMode="numeric"
                                            placeholder="Betrag"
                                            value={amounts[player.id] ?? ""}
                                            onChange={(event) =>
                                                setAmounts({ ...amounts, [player.id]: event.target.value })
                                            }
                                        />
                                        <button
                                            className="back-link"
                                            type="submit"
                                            disabled={player.money === 0 || !amounts[player.id]}
                                        >
                                            Setzen
                                        </button>
                                        <button
                                            className="back-link"
                                            type="button"
                                            disabled={player.money === 0}
                                            onClick={() => bet(player.money)}
                                        >
                                            All-in
                                        </button>
                                    </form>
                                </>
                            )}
                        </li>
                    );
                })}
            </ul>

            {pot > 0 && (
                <div className={round?.answerShown ? "duel-payout duel-payout-now" : "duel-payout"}>
                    <h2>
                        {sidePot
                            ? `Wer gewinnt den Rest (${formatMoney(pot)})?`
                            : contenders.length === 1
                              ? "Alle anderen sind raus"
                              : "Wer gewinnt den Topf?"}
                    </h2>
                    {contenders.length > 1 && (
                        <div className="duel-buttons">
                            {contenders.map((player) => (
                                <button
                                    className="back-link duel-winner"
                                    type="button"
                                    key={player.id}
                                    aria-pressed={winners.includes(player.id)}
                                    style={{ borderColor: player.color }}
                                    onClick={() =>
                                        setWinners(
                                            winners.includes(player.id)
                                                ? winners.filter((id) => id !== player.id)
                                                : [...winners, player.id],
                                        )
                                    }
                                >
                                    {player.name}
                                </button>
                            ))}
                        </div>
                    )}
                    {closest.length > 0 && (
                        <p className="duel-closest-note">
                            Am nächsten dran:{" "}
                            {players
                                .filter((player) => closest.includes(player.id))
                                .map((player) => player.name)
                                .join(" & ")}
                        </p>
                    )}
                    {rest > 0 && (
                        <p className="duel-closest-note">
                            Side-Pot: All-in reicht nicht für alles. {formatMoney(rest)} bleiben im Topf, danach wählst
                            du dafür den nächsten Gewinner.
                        </p>
                    )}
                    <button className="broadcast-action" type="button" disabled={chosen.length === 0} onClick={award}>
                        {chosen.length === 0
                            ? "Erst Gewinner antippen"
                            : chosen.length === 1
                              ? `${formatMoney(paid)} an ${chosen[0].name}`
                              : `${formatMoney(paid)} auf ${chosen.length} teilen`}
                    </button>
                </div>
            )}
        </section>
    );
}
