// Pure game rules for "Duell um die Geld". Money, stakes and writing happen on the table; this mirrors them.
import { z } from "zod";

export const DUEL_COLORS = ["#f895c4", "#75e6b5", "#f6dc6f", "#7cc4ff", "#ff9f68", "#c3a6ff", "#ff6b6b", "#a8e05f"];
const HISTORY_LIMIT = 60;

export type DuelPlayer = { id: string; name: string; color: string; money: number; stake: number; folded: boolean; guess?: string };

export type DuelRound = {
    questionId: string;
    prompt: string;
    answer: string;
    unit: string;
    hints: string[];
    hintsShown: number;
    questionShown: boolean;
    answerShown: boolean;
    timerEndsAt?: string | null;
};

export type DuelSnapshot = {
    players: DuelPlayer[];
    round: DuelRound | null;
    roundNumber: number;
    pot: number;
    usedQuestionIds: string[];
    finished?: boolean;
};

export type DuelState = DuelSnapshot & { history: DuelSnapshot[] };

const id = z.string().uuid();
const amount = z.number().int().min(0).max(1_000_000_000);

export const duelActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("select-question"), questionId: id }),
    z.object({ type: z.literal("show-question") }),
    z.object({ type: z.literal("show-hint") }),
    z.object({ type: z.literal("hide-hint") }),
    z.object({ type: z.literal("show-answer") }),
    z.object({ type: z.literal("bet"), playerId: id, amount: amount.positive() }),
    z.object({ type: z.literal("ante"), amount: amount.positive() }),
    z.object({ type: z.literal("fold"), playerId: id, folded: z.boolean() }),
    z.object({ type: z.literal("award-pot"), winnerIds: z.array(id).min(1) }),
    z.object({ type: z.literal("refund") }),
    z.object({ type: z.literal("end-round") }),
    z.object({ type: z.literal("set-money"), playerId: id, money: amount }),
    z.object({ type: z.literal("set-guess"), playerId: id, guess: z.string().trim().max(20) }),
    z.object({ type: z.literal("start-timer"), seconds: z.number().int().min(5).max(600) }),
    z.object({ type: z.literal("stop-timer") }),
    z.object({ type: z.literal("finish"), finished: z.boolean() }),
    z.object({ type: z.literal("undo") }),
]);

export type DuelAction = z.infer<typeof duelActionSchema>;
export type RoundQuestion = Pick<DuelRound, "questionId" | "prompt" | "answer" | "unit" | "hints">;

export class DuelRuleError extends Error {}

export function createDuelState(names: string[], startMoney: number, newId: () => string): DuelState {
    return {
        players: names.map((name, index) => ({ id: newId(), name, color: DUEL_COLORS[index % DUEL_COLORS.length], money: startMoney, stake: 0, folded: false })),
        round: null,
        roundNumber: 0,
        pot: 0,
        usedQuestionIds: [],
        history: [],
    };
}

export function isOut(player: DuelPlayer) {
    return player.money === 0 && player.stake === 0;
}

export function highestStake(players: DuelPlayer[]) {
    return Math.max(0, ...players.map((player) => player.stake));
}

// What "Mitgehen" costs this Player; someone with less than that goes all-in.
export function amountToCall(players: DuelPlayer[], player: DuelPlayer) {
    return Math.min(highestStake(players) - player.stake, player.money);
}

// Reads what a Host types for a written answer: "8.849", "1,5", "ca. 300 Meter".
export function parseNumber(text: string) {
    const match = text.replace(/(\d)[ '](?=\d{3}\b)/g, "$1").match(/-?\d+(?:[.,]\d+)*/);
    if (!match) return null;
    let digits = match[0];
    if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(digits)) digits = digits.replaceAll(".", "");
    const value = Number(digits.replace(",", "."));
    return Number.isFinite(value) ? value : null;
}

// Who is nearest among those still in the round; empty when nothing can be compared.
export function closestIds(players: DuelPlayer[], answer: string) {
    const target = parseNumber(answer);
    if (target === null) return [];
    const distances = players.flatMap((player) => {
        const guess = player.folded ? null : parseNumber(player.guess ?? "");
        return guess === null ? [] : [{ id: player.id, distance: Math.abs(guess - target) }];
    });
    const best = Math.min(...distances.map((entry) => entry.distance));
    return distances.filter((entry) => entry.distance === best).map((entry) => entry.id);
}

function withPlayer(players: DuelPlayer[], playerId: string, change: (player: DuelPlayer) => DuelPlayer) {
    if (!players.some((player) => player.id === playerId)) throw new DuelRuleError("Unbekannter Spieler.");
    return players.map((player) => (player.id === playerId ? change(player) : player));
}

function requireRound(state: DuelSnapshot) {
    if (!state.round) throw new DuelRuleError("Es läuft gerade keine Frage.");
    return state.round;
}

function clearedBets(players: DuelPlayer[]) {
    return players.map((player) => ({ ...player, stake: 0, folded: false }));
}

// Written answers stay on screen after the payout and go only with the question.
function clearedRound(players: DuelPlayer[]) {
    return clearedBets(players).map((player) => ({ ...player, guess: "" }));
}

function step(state: DuelSnapshot, action: Exclude<DuelAction, { type: "undo" }>, question?: RoundQuestion): DuelSnapshot {
    switch (action.type) {
        case "select-question": {
            if (!question) throw new DuelRuleError("Frage nicht gefunden.");
            if (state.pot > 0) throw new DuelRuleError("Erst den Topf verteilen oder zurückgeben.");
            return {
                ...state,
                players: clearedRound(state.players),
                finished: false,
                round: { ...question, hintsShown: 0, questionShown: false, answerShown: false },
                roundNumber: state.round && !state.round.questionShown ? state.roundNumber : state.roundNumber + 1,
                usedQuestionIds: state.usedQuestionIds.includes(question.questionId) ? state.usedQuestionIds : [...state.usedQuestionIds, question.questionId],
            };
        }
        case "show-question":
            return { ...state, round: { ...requireRound(state), questionShown: true } };
        case "show-hint": {
            const round = requireRound(state);
            if (round.hintsShown >= round.hints.length) throw new DuelRuleError("Keine weiteren Hinweise.");
            return { ...state, round: { ...round, questionShown: true, hintsShown: round.hintsShown + 1 } };
        }
        case "hide-hint": {
            const round = requireRound(state);
            return { ...state, round: { ...round, hintsShown: Math.max(0, round.hintsShown - 1) } };
        }
        case "show-answer":
            return { ...state, round: { ...requireRound(state), questionShown: true, answerShown: true, timerEndsAt: null } };
        case "bet": {
            // Betting more than a Player owns means all-in.
            let moved = 0;
            const players = withPlayer(state.players, action.playerId, (player) => {
                moved = Math.min(action.amount, player.money);
                if (moved === 0) throw new DuelRuleError(`${player.name} hat kein Geld mehr.`);
                return { ...player, money: player.money - moved, stake: player.stake + moved, folded: false };
            });
            return { ...state, players, pot: state.pot + moved };
        }
        case "ante": {
            let moved = 0;
            const players = state.players.map((player) => {
                const paid = Math.min(action.amount, player.money);
                moved += paid;
                return { ...player, money: player.money - paid, stake: player.stake + paid };
            });
            return { ...state, players, pot: state.pot + moved };
        }
        case "fold":
            return { ...state, players: withPlayer(state.players, action.playerId, (player) => ({ ...player, folded: action.folded })) };
        case "award-pot": {
            if (state.pot === 0) throw new DuelRuleError("Der Topf ist leer.");
            const winners = state.players.filter((player) => action.winnerIds.includes(player.id));
            if (winners.length === 0) throw new DuelRuleError("Unbekannter Spieler.");
            const share = Math.floor(state.pot / winners.length);
            let remainder = state.pot - share * winners.length;
            const players = clearedBets(state.players).map((player) => {
                if (!action.winnerIds.includes(player.id)) return player;
                const extra = remainder > 0 ? 1 : 0;
                remainder -= extra;
                return { ...player, money: player.money + share + extra };
            });
            return { ...state, players, pot: 0 };
        }
        case "refund":
            return { ...state, players: clearedBets(state.players.map((player) => ({ ...player, money: player.money + player.stake }))), pot: 0 };
        case "end-round":
            if (state.pot > 0) throw new DuelRuleError("Erst den Topf verteilen oder zurückgeben.");
            return { ...state, players: clearedRound(state.players), round: null };
        case "set-money":
            return { ...state, players: withPlayer(state.players, action.playerId, (player) => ({ ...player, money: action.money })) };
        case "set-guess":
            requireRound(state);
            return { ...state, players: withPlayer(state.players, action.playerId, (player) => ({ ...player, guess: action.guess })) };
        case "start-timer":
            return { ...state, round: { ...requireRound(state), questionShown: true, timerEndsAt: new Date(Date.now() + action.seconds * 1000).toISOString() } };
        case "stop-timer":
            return { ...state, round: { ...requireRound(state), timerEndsAt: null } };
        case "finish":
            if (!action.finished) return { ...state, finished: false };
            if (state.pot > 0) throw new DuelRuleError("Erst den Topf verteilen oder zurückgeben.");
            return { ...state, players: clearedRound(state.players), round: null, finished: true };
    }
}

export function applyDuelAction(state: DuelState, action: DuelAction, question?: RoundQuestion): DuelState {
    const { history, ...current } = state;
    if (action.type === "undo") {
        const previous = history.at(-1);
        if (!previous) throw new DuelRuleError("Nichts zum Rückgängigmachen.");
        return { ...previous, history: history.slice(0, -1) };
    }
    return { ...step(current, action, question), history: [...history, current].slice(-HISTORY_LIMIT) };
}

export type DuelScreen = {
    title: string;
    revision: number;
    roundNumber: number;
    pot: number;
    players: DuelPlayer[];
    question: { prompt: string; unit: string; hints: string[]; answer: string | null } | null;
    closestIds: string[];
    timerEndsAt: string | null;
    finished: boolean;
};

// What the public screen may see: nothing the Host has not revealed.
export function toDuelScreen(title: string, revision: number, state: DuelState): DuelScreen {
    const round = state.round;
    return {
        title,
        revision,
        roundNumber: state.roundNumber,
        pot: state.pot,
        // Written answers are secret until the right one is out.
        players: state.players.map((player) => ({ ...player, guess: round?.answerShown ? player.guess ?? "" : "" })),
        closestIds: round?.answerShown ? closestIds(state.players, round.answer) : [],
        timerEndsAt: round?.timerEndsAt ?? null,
        finished: state.finished ?? false,
        question: round?.questionShown
            ? { prompt: round.prompt, unit: round.unit, hints: round.hints.slice(0, round.hintsShown), answer: round.answerShown ? round.answer : null }
            : null,
    };
}

export function formatMoney(value: number) {
    return `${value.toLocaleString("de-DE")} €`;
}
