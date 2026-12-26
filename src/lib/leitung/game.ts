// "Heiße Leitung": a topic, hidden words under play money, and one phone line. Whoever has an idea
// calls; one caller is put through and says it out loud. All rules as pure functions.
import { z } from "zod";

export const MAX_PLAYERS = 8;
// Between the first call and the connection: everybody who calls meanwhile has the same chance.
export const CONNECT_MS = 2500;
export const LOCK_MS = 10_000;
export const DEFAULT_SETTINGS = { seconds: 90, values: [5, 10, 20, 50, 100, 200], repeat: false };

export type CallPlayer = { id: string; name: string; token: string; money: number; out: boolean };
export type Term = { text: string; value: number; open: boolean; winnerId: string | null };
export type Settings = typeof DEFAULT_SETTINGS;
export type CallState = {
    settings: Settings;
    players: CallPlayer[];
    round: {
        number: number;
        topic: string;
        source: string;
        terms: Term[];
        // The round's clock stands while somebody is on the line or the Host paused it.
        leftMs: number;
        runningSince: number | null;
        paused: boolean;
        calls: string[];
        connectAt: number | null;
        // Decides who of the callers is put through; fixed with the first call, so every reader agrees.
        draw: number;
        line: string | null;
        // Counts the connections, so that a verdict sent twice counts once.
        lineNo: number;
        // The number of the last connection that answered wrong, for the TV.
        wrong: number;
        lockedUntil: Record<string, number>;
        over: boolean;
    } | null;
    roundsPlayed: number;
    finished: boolean;
};
export type Topic = { title: string; terms: string[]; source: string };

const name = z.string().trim().min(1).max(30);
const index = z.number().int().min(0).max(7);
export const settingsSchema = z.object({
    seconds: z.number().int().min(10).max(600),
    values: z.array(z.number().int().min(1).max(100_000)).min(1).max(8),
    repeat: z.boolean(),
});
export const hostActionSchema = z.discriminatedUnion("type", [
    // round: the number of the round to start, so that a double tap starts one.
    z.object({ type: z.literal("start"), round: z.number().int().min(1), topicId: z.string().uuid().optional() }),
    z.object({ type: z.literal("right"), index, call: z.number().int() }),
    z.object({ type: z.literal("wrong"), call: z.number().int() }),
    z.object({ type: z.literal("hang-up"), call: z.number().int() }),
    z.object({ type: z.literal("open"), index }),
    z.object({ type: z.literal("cover"), index }),
    z.object({ type: z.literal("pause"), paused: z.boolean() }),
    z.object({ type: z.literal("more-time") }),
    z.object({ type: z.literal("end-round") }),
    z.object({ type: z.literal("cancel-round") }),
    z.object({ type: z.literal("adjust"), playerId: z.string(), money: z.number().int().min(0).max(10_000_000) }),
    z.object({ type: z.literal("set-out"), playerId: z.string(), out: z.boolean() }),
    z.object({ type: z.literal("settings"), settings: settingsSchema }),
    z.object({ type: z.literal("finish") }),
    z.object({ type: z.literal("resume") }),
]);
export const playerActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("join"), name }),
    z.object({ type: z.literal("call"), round: z.number().int().min(1) }),
]);
export type HostAction = z.infer<typeof hostActionSchema>;
export type PlayerAction = z.infer<typeof playerActionSchema>;

export class CallRuleError extends Error {}

export const createCallState = (): CallState => ({
    settings: DEFAULT_SETTINGS,
    players: [],
    round: null,
    roundsPlayed: 0,
    finished: false,
});

type Round = NonNullable<CallState["round"]>;
const withRound = (state: CallState, round: Partial<Round>): CallState => ({
    ...state,
    round: { ...state.round!, ...round },
});

export const timeLeft = (round: Pick<Round, "leftMs" | "runningSince">, now: number) =>
    Math.max(0, round.leftMs - (round.runningSince === null ? 0 : now - round.runningSince));

const stop = (round: Round, now: number) => ({ leftMs: timeLeft(round, now), runningSince: null });
const resume = (round: Round, now: number, paused = round.paused) => ({
    runningSince: paused ? null : now,
    leftMs: round.leftMs,
});

// What happens by time passing: a ringing phone is put through.
export function settle(state: CallState, now: number): CallState {
    const round = state.round;
    if (!round || round.connectAt === null || now < round.connectAt) return state;
    const callers = round.calls.filter((id) => state.players.some((p) => p.id === id && !p.out));
    if (callers.length === 0) return withRound(state, { calls: [], connectAt: null });
    return withRound(state, {
        // The clock stood still from the moment of the connection.
        ...stop(round, round.connectAt),
        line: callers[round.draw % callers.length],
        lineNo: round.lineNo + 1,
        calls: [],
        connectAt: null,
    });
}

const hungUp = (round: Round, now: number) => ({
    line: null,
    ...(round.over ? {} : resume(round, now)),
});

const endRound = (state: CallState): CallState =>
    withRound(state, {
        over: true,
        line: null,
        calls: [],
        connectAt: null,
        runningSince: null,
        terms: state.round!.terms.map((term) => ({ ...term, open: true })),
    });

const pay = (players: CallPlayer[], id: string | null, amount: number) =>
    players.map((player) => (player.id === id ? { ...player, money: Math.max(0, player.money + amount) } : player));

export function applyHostAction(before: CallState, action: HostAction, now: number, topic?: Topic): CallState {
    const state = settle(before, now);
    const round = state.round;
    switch (action.type) {
        case "start": {
            if (action.round !== state.roundsPlayed + 1) return state;
            if (!topic) throw new CallRuleError("Kein Thema mehr übrig. Lege neue an oder erlaube Wiederholungen.");
            const { values, seconds } = state.settings;
            return {
                ...state,
                finished: false,
                roundsPlayed: action.round,
                round: {
                    number: action.round,
                    topic: topic.title,
                    source: topic.source,
                    terms: topic.terms.map((text, i) => ({
                        text,
                        value: values[Math.min(i, values.length - 1)],
                        open: false,
                        winnerId: null,
                    })),
                    leftMs: seconds * 1000,
                    runningSince: now,
                    paused: false,
                    calls: [],
                    connectAt: null,
                    draw: 0,
                    line: null,
                    lineNo: 0,
                    wrong: 0,
                    lockedUntil: {},
                    over: false,
                },
            };
        }
        case "adjust":
            return {
                ...state,
                players: state.players.map((p) => (p.id === action.playerId ? { ...p, money: action.money } : p)),
            };
        case "set-out": {
            const next = {
                ...state,
                players: state.players.map((p) => (p.id === action.playerId ? { ...p, out: action.out } : p)),
            };
            // Somebody who leaves frees the line.
            return action.out && round?.line === action.playerId ? withRound(next, hungUp(round, now)) : next;
        }
        case "settings":
            return { ...state, settings: action.settings };
        case "finish":
            return { ...(round && !round.over ? endRound(state) : state), finished: true };
        case "resume":
            return { ...state, finished: false };
    }
    if (!round) return state;
    switch (action.type) {
        case "right": {
            const term = round.terms[action.index];
            if (action.call !== round.lineNo || round.line === null || !term || term.open) return state;
            const terms = round.terms.map((item, i) =>
                i === action.index ? { ...item, open: true, winnerId: round.line } : item,
            );
            const next = withRound(
                { ...state, players: pay(state.players, round.line, term.value) },
                { terms, ...hungUp(round, now) },
            );
            return terms.every((item) => item.open) ? endRound(next) : next;
        }
        case "wrong":
        case "hang-up": {
            if (action.call !== round.lineNo || round.line === null) return state;
            const lockedUntil =
                action.type === "wrong" ? { ...round.lockedUntil, [round.line]: now + LOCK_MS } : round.lockedUntil;
            const wrong = action.type === "wrong" ? round.lineNo : round.wrong;
            return withRound(state, { lockedUntil, wrong, ...hungUp(round, now) });
        }
        // Uncover a word without anybody earning it.
        case "open": {
            const terms = round.terms.map((item, i) => (i === action.index ? { ...item, open: true } : item));
            const next = withRound(state, { terms });
            return terms.every((item) => item.open) ? endRound(next) : next;
        }
        // Take back a wrong tap: the word hides again and the money goes back.
        case "cover": {
            const term = round.terms[action.index];
            if (!term?.open) return state;
            const terms = round.terms.map((item, i) =>
                i === action.index ? { ...item, open: false, winnerId: null } : item,
            );
            return withRound(
                { ...state, players: pay(state.players, term.winnerId, -term.value) },
                { terms, over: false, ...(round.over ? resume(round, now) : {}) },
            );
        }
        case "pause":
            if (round.over || round.line !== null) return withRound(state, { paused: action.paused });
            return withRound(
                state,
                action.paused
                    ? { paused: true, calls: [], connectAt: null, ...stop(round, now) }
                    : { paused: false, ...resume(round, now, false) },
            );
        case "more-time":
            if (round.over) return state;
            return withRound(state, {
                leftMs: state.settings.seconds * 1000,
                runningSince: round.line === null && !round.paused ? now : null,
            });
        case "end-round":
            return round.over ? state : endRound(state);
        case "cancel-round": {
            // As if it had never been: nobody keeps anything from it.
            const players = round.terms.reduce((list, t) => pay(list, t.winnerId, -t.value), state.players);
            return { ...state, players, round: null, roundsPlayed: state.roundsPlayed - 1 };
        }
        default:
            return state;
    }
}

// Why this phone cannot call right now; null means it can.
export function callBlock(state: CallState, playerId: string, now: number) {
    const round = state.round;
    if (state.finished) return "finished" as const;
    if (!round) return "waiting" as const;
    if (round.over) return "over" as const;
    if (round.line !== null) return round.line === playerId ? ("you" as const) : ("busy" as const);
    if (round.paused) return "paused" as const;
    if ((round.lockedUntil[playerId] ?? 0) > now) return "locked" as const;
    if (timeLeft(round, now) === 0) return "time" as const;
    return null;
}

export function applyPlayerAction(
    before: CallState,
    token: string,
    action: PlayerAction,
    now: number,
    random: () => number,
    newId: () => string,
): CallState {
    const state = settle(before, now);
    const player = state.players.find((item) => item.token === token);
    if (action.type === "join") {
        if (player) return state;
        // A new phone with the same name takes over the seat, money included.
        const same = state.players.find((item) => item.name.toLowerCase() === action.name.toLowerCase());
        if (same) return { ...state, players: state.players.map((p) => (p === same ? { ...p, token } : p)) };
        if (state.players.length >= MAX_PLAYERS) throw new CallRuleError("Das Spiel ist voll.");
        return {
            ...state,
            players: [...state.players, { id: newId(), name: action.name, token, money: 0, out: false }],
        };
    }
    const round = state.round;
    if (!player || player.out || !round || round.number !== action.round) return state;
    if (callBlock(state, player.id, now) !== null || round.calls.includes(player.id)) return state;
    return withRound(state, {
        calls: [...round.calls, player.id],
        connectAt: round.connectAt ?? now + CONNECT_MS,
        draw: round.connectAt === null ? Math.floor(random() * 1_000_000) : round.draw,
    });
}

const clockOf = (round: Round) => ({ leftMs: round.leftMs, runningSince: round.runningSince, paused: round.paused });
const namesOf = (state: CallState) => new Map(state.players.map((player) => [player.id, player.name]));
const scores = (state: CallState) =>
    state.players.filter((p) => !p.out).map(({ id, name, money }) => ({ id, name, money }));

// The TV: a covered word is never sent.
export function toCallScreen(title: string, revision: number, before: CallState, now: number) {
    const state = settle(before, now);
    const names = namesOf(state);
    const round = state.round;
    return {
        title,
        revision,
        serverNow: now,
        finished: state.finished,
        players: scores(state),
        round: round && {
            number: round.number,
            topic: round.topic,
            terms: round.terms.map((term) => ({
                value: term.value,
                text: term.open ? term.text : null,
                winner: term.winnerId ? (names.get(term.winnerId) ?? null) : null,
            })),
            clock: clockOf(round),
            connectAt: round.connectAt,
            line: round.line ? (names.get(round.line) ?? null) : null,
            lineNo: round.lineNo,
            wrong: round.wrong,
            over: round.over,
        },
    };
}
export type CallScreen = ReturnType<typeof toCallScreen>;

export function toPlayerView(revision: number, before: CallState, token: string, now: number) {
    const state = settle(before, now);
    const player = state.players.find((item) => item.token === token);
    const round = state.round;
    return {
        revision,
        serverNow: now,
        finished: state.finished,
        champion: Boolean(player && state.finished && state.players.every((p) => p.money <= player.money)),
        you: player
            ? {
                  name: player.name,
                  money: player.money,
                  out: player.out,
                  block: callBlock(state, player.id, now),
                  calling: Boolean(round?.calls.includes(player.id)),
                  lockedUntil: round?.lockedUntil[player.id] ?? 0,
              }
            : null,
        round: round && { number: round.number, topic: round.topic, connectAt: round.connectAt, clock: clockOf(round) },
    };
}
export type PlayerView = ReturnType<typeof toPlayerView>;

export function toHostView(revision: number, before: CallState, now: number) {
    const state = settle(before, now);
    return {
        revision,
        serverNow: now,
        ...state,
        players: state.players.map(({ id, name, money, out }) => ({ id, name, money, out })),
    };
}
export type HostView = ReturnType<typeof toHostView>;
