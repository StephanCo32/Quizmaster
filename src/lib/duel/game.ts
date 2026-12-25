// Pure game rules for "Duell um die Geld". Money, stakes and writing happen on the table; this mirrors them.
import { z } from "zod";

export const DUEL_COLORS = ["#f895c4", "#75e6b5", "#f6dc6f", "#7cc4ff", "#ff9f68", "#c3a6ff", "#ff6b6b", "#a8e05f"];
const HISTORY_LIMIT = 60;

// The usual poker chips with their classic values. A stored value of 0 means the colour is not in play.
export const CHIP_COLORS = [
    { name: "Weiß", fill: "#f4f1ea", ink: "#1b1330", edge: "#2553c7", value: 1 },
    { name: "Rot", fill: "#c22f45", ink: "#ffffff", value: 5 },
    { name: "Blau", fill: "#2553c7", ink: "#ffffff", value: 10 },
    { name: "Grün", fill: "#1f8a55", ink: "#ffffff", value: 25 },
    { name: "Schwarz", fill: "#17141f", ink: "#ffffff", value: 100 },
    { name: "Lila", fill: "#6c35b5", ink: "#ffffff", value: 500 },
    { name: "Gelb", fill: "#f2c230", ink: "#1b1330", value: 1000 },
];
// Purple and yellow are there for whoever wants them.
export const DEFAULT_CHIPS = CHIP_COLORS.map((chip) => (chip.value <= 100 ? chip.value : 0));

// Smallest value first, as the chips lie on the table.
export function chipsInPlay(values: number[] = DEFAULT_CHIPS) {
    return CHIP_COLORS.map((chip, index) => ({ ...chip, value: values[index] ?? 0 }))
        .filter((chip) => chip.value > 0)
        .sort((a, b) => a.value - b.value);
}

export type DuelPlayer = {
    id: string;
    name: string;
    color: string;
    money: number;
    stake: number;
    folded: boolean;
    guess?: string;
};

export type DuelRound = {
    questionId: string;
    prompt: string;
    answer: string;
    unit: string;
    hints: string[];
    category?: string;
    // Set when the wheel chose the category: its segments, for the screen to spin.
    wheel?: string[];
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
    // What is in the pot is left over from a payout: only those with money in it can win it.
    sidePot?: boolean;
};

// Settings stay outside the history, so that "undo" never changes them. No categories means all.
// "repeat": questions from earlier games may be drawn again.
export type DuelSettings = { categories?: string[]; chips?: number[]; repeat?: boolean };
// lastCommand names the change saved last, so that sending it again is recognised.
export type DuelState = DuelSnapshot & DuelSettings & { history: DuelSnapshot[]; lastCommand?: string };

const id = z.string().uuid();
const amount = z.number().int().min(0).max(1_000_000_000);
export const categoryName = z.string().trim().min(1).max(60);
export const categorySelection = z.array(categoryName).min(1).max(100);
export const chipValues = z.array(amount.max(1_000_000)).length(CHIP_COLORS.length);

export const duelActionSchema = z.discriminatedUnion("type", [
    z.object({
        type: z.literal("select-question"),
        questionId: id,
        wheel: z.array(categoryName).min(1).max(100).optional(),
    }),
    z.object({ type: z.literal("set-categories"), categories: categorySelection.nullable() }),
    z.object({ type: z.literal("set-chips"), chips: chipValues }),
    z.object({ type: z.literal("set-repeat"), repeat: z.boolean() }),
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
export type RoundQuestion = Pick<DuelRound, "questionId" | "prompt" | "answer" | "unit" | "hints" | "category">;

export class DuelRuleError extends Error {}

export function createDuelState(
    names: string[],
    startMoney: number,
    newId: () => string,
    settings: DuelSettings = {},
): DuelState {
    return {
        ...settings,
        players: names.map((name, index) => ({
            id: newId(),
            name,
            color: DUEL_COLORS[index % DUEL_COLORS.length],
            money: startMoney,
            stake: 0,
            folded: false,
        })),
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
    // Phone keyboards type a longer dash for minus, and other spaces or apostrophes between thousands.
    const plain = text.replace(/[−–](?=\d)/g, "-").replace(/(\d)[\s'’](?=\d{3}\b)/g, "$1");
    const match = plain.match(/-?\d+(?:[.,]\d+)*/);
    if (!match) return null;
    let digits = match[0];
    if (/^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/.test(digits)) digits = digits.replaceAll(".", "");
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

// Who can still be given what is in the pot.
export function potContenders(players: DuelPlayer[], sidePot?: boolean) {
    return players.filter((player) => !player.folded && (sidePot ? player.stake > 0 : !isOut(player)));
}

// Pays the winners. Someone all-in wins from each Player at most what they put in themselves;
// what is beyond that stays in the pot, unless only one Player has a claim to it.
export function splitPot(players: DuelPlayer[], winnerIds: string[]) {
    const limit = (player: DuelPlayer) => (player.money === 0 ? player.stake : Infinity);
    const winners = players.filter((player) => winnerIds.includes(player.id));
    if (winners.length === 0) throw new DuelRuleError("Unbekannter Spieler.");
    const limits = [...new Set(winners.map(limit))].filter((value) => value > 0).sort((a, b) => a - b);
    const top = limits.at(-1);
    if (top === undefined) throw new DuelRuleError("Wer nichts im Topf hat, kann ihn nicht gewinnen.");

    const won = new Map<string, number>();
    let paidUpTo = 0;
    for (const level of limits) {
        const layer = players.reduce(
            (sum, player) => sum + Math.min(player.stake, level) - Math.min(player.stake, paidUpTo),
            0,
        );
        const takers = winners.filter((player) => limit(player) >= level);
        takers.forEach((player, index) =>
            won.set(
                player.id,
                (won.get(player.id) ?? 0) + Math.floor(layer / takers.length) + (index < layer % takers.length ? 1 : 0),
            ),
        );
        paidUpTo = level;
    }

    let next = players.map((player) => ({
        ...player,
        money: player.money + (won.get(player.id) ?? 0),
        stake: player.stake - Math.min(player.stake, top),
    }));
    let rest = next.reduce((sum, player) => sum + player.stake, 0);
    const claimants = potContenders(next, true);
    if (rest > 0 && claimants.length < 2) {
        // Nobody to play for it against: it goes to the one left, or back to whoever put it in.
        next = next.map((player) => ({
            ...player,
            money: player.money + (claimants.length === 0 ? player.stake : player.id === claimants[0].id ? rest : 0),
            stake: 0,
        }));
        rest = 0;
    }
    return { players: rest > 0 ? next : clearedBets(next), pot: rest };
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

type Move = Exclude<DuelAction, { type: "undo" | "set-categories" | "set-chips" | "set-repeat" }>;

function step(state: DuelSnapshot, action: Move, question?: RoundQuestion): DuelSnapshot {
    switch (action.type) {
        case "select-question": {
            if (!question) throw new DuelRuleError("Frage nicht gefunden.");
            if (state.pot > 0) throw new DuelRuleError("Erst den Topf verteilen oder zurückgeben.");
            if (action.wheel && !action.wheel.includes(question.category ?? ""))
                throw new DuelRuleError("Diese Frage passt nicht zur Kategorie.");
            return {
                ...state,
                players: clearedRound(state.players),
                finished: false,
                round: { ...question, wheel: action.wheel, hintsShown: 0, questionShown: false, answerShown: false },
                roundNumber: state.round && !state.round.questionShown ? state.roundNumber : state.roundNumber + 1,
                usedQuestionIds: state.usedQuestionIds.includes(question.questionId)
                    ? state.usedQuestionIds
                    : [...state.usedQuestionIds, question.questionId],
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
            return {
                ...state,
                round: { ...requireRound(state), questionShown: true, answerShown: true, timerEndsAt: null },
            };
        case "bet": {
            // Betting more than a Player owns means all-in.
            let moved = 0;
            const players = withPlayer(state.players, action.playerId, (player) => {
                moved = Math.min(action.amount, player.money);
                if (moved === 0) throw new DuelRuleError(`${player.name} hat kein Geld mehr.`);
                return { ...player, money: player.money - moved, stake: player.stake + moved, folded: false };
            });
            return { ...state, players, pot: state.pot + moved, finished: false };
        }
        case "ante": {
            let moved = 0;
            const players = state.players.map((player) => {
                const paid = player.folded ? 0 : Math.min(action.amount, player.money);
                moved += paid;
                return { ...player, money: player.money - paid, stake: player.stake + paid };
            });
            if (moved === 0) throw new DuelRuleError("Niemand kann mehr etwas setzen.");
            return { ...state, players, pot: state.pot + moved, finished: false };
        }
        case "fold":
            return {
                ...state,
                players: withPlayer(state.players, action.playerId, (player) => ({ ...player, folded: action.folded })),
            };
        case "award-pot": {
            if (state.pot === 0) throw new DuelRuleError("Der Topf ist leer.");
            const paid = splitPot(state.players, action.winnerIds);
            return { ...state, players: paid.players, pot: paid.pot, sidePot: paid.pot > 0 };
        }
        case "refund":
            return {
                ...state,
                players: clearedBets(
                    state.players.map((player) => ({ ...player, money: player.money + player.stake })),
                ),
                pot: 0,
                sidePot: false,
            };
        case "end-round":
            if (state.pot > 0) throw new DuelRuleError("Erst den Topf verteilen oder zurückgeben.");
            return { ...state, players: clearedRound(state.players), round: null };
        case "set-money":
            return {
                ...state,
                players: withPlayer(state.players, action.playerId, (player) => ({ ...player, money: action.money })),
            };
        case "set-guess":
            requireRound(state);
            return {
                ...state,
                players: withPlayer(state.players, action.playerId, (player) => ({ ...player, guess: action.guess })),
            };
        case "start-timer":
            return {
                ...state,
                round: {
                    ...requireRound(state),
                    questionShown: true,
                    timerEndsAt: new Date(Date.now() + action.seconds * 1000).toISOString(),
                },
            };
        case "stop-timer":
            return { ...state, round: { ...requireRound(state), timerEndsAt: null } };
        case "finish":
            if (!action.finished) return { ...state, finished: false };
            if (state.pot > 0) throw new DuelRuleError("Erst den Topf verteilen oder zurückgeben.");
            return { ...state, players: clearedRound(state.players), round: null, finished: true };
    }
}

export function applyDuelAction(state: DuelState, action: DuelAction, question?: RoundQuestion): DuelState {
    const { history, categories, chips, repeat, ...current } = state;
    const settings = { categories, chips, repeat };
    if (action.type === "set-categories") return { ...state, categories: action.categories ?? undefined };
    if (action.type === "set-chips") return { ...state, chips: action.chips };
    if (action.type === "set-repeat") return { ...state, repeat: action.repeat };
    if (action.type === "undo") {
        const previous = history.at(-1);
        if (!previous) throw new DuelRuleError("Nichts zum Rückgängigmachen.");
        return { ...previous, ...settings, history: history.slice(0, -1) };
    }
    return { ...step(current, action, question), ...settings, history: [...history, current].slice(-HISTORY_LIMIT) };
}

export type DuelScreen = {
    title: string;
    revision: number;
    roundNumber: number;
    pot: number;
    players: DuelPlayer[];
    question: { prompt: string; unit: string; hints: string[]; answer: string | null } | null;
    closestIds: string[];
    category: string | null;
    // Only until the question is up: the wheel to spin and where it stops.
    wheel: { key: string; segments: string[]; index: number } | null;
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
        players: state.players.map((player) => ({ ...player, guess: round?.answerShown ? (player.guess ?? "") : "" })),
        closestIds: round?.answerShown ? closestIds(state.players, round.answer) : [],
        // After a spin the category stays with the wheel until the question is shown.
        category: round && (round.questionShown || !round.wheel) ? round.category || null : null,
        wheel:
            round?.wheel && !round.questionShown
                ? { key: round.questionId, segments: round.wheel, index: round.wheel.indexOf(round.category ?? "") }
                : null,
        timerEndsAt: round?.timerEndsAt ?? null,
        finished: state.finished ?? false,
        question: round?.questionShown
            ? {
                  prompt: round.prompt,
                  unit: round.unit,
                  hints: round.hints.slice(0, round.hintsShown),
                  answer: round.answerShown ? round.answer : null,
              }
            : null,
    };
}

// What each Player just took out of the pot, for the screen to celebrate. A refund or a
// correction by hand is not a win.
export function potGains(before: DuelScreen, after: DuelScreen) {
    const gains: Record<string, number> = {};
    if (after.pot >= before.pot || after.revision <= before.revision) return gains;
    for (const player of after.players) {
        const old = before.players.find((entry) => entry.id === player.id);
        // Winning leaves a Player with more than they had before the stake; shown is what they collect.
        if (old && player.money + player.stake > old.money + old.stake) gains[player.id] = player.money - old.money;
    }
    return gains;
}

// Two Players of the same name could not be told apart, on the table or in the evening ranking.
export function repeatedName(names: string[]) {
    const seen = new Set<string>();
    return names.find((name) => {
        const key = name.trim().toLocaleLowerCase("de");
        return seen.has(key) || !seen.add(key);
    });
}

// A game's choice of categories follows a rename, and loses a removed one. Undefined means all.
export function renamedSelection(selected: string[], from: string, to: string) {
    const next = [...new Set(selected.map((name) => (name === from ? to : name)).filter(Boolean))];
    return next.length > 0 ? next : undefined;
}

export function formatMoney(value: number) {
    return `${value.toLocaleString("de-DE")} €`;
}
