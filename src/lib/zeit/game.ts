// "Zeitauktion": everyone has a pool of time, whoever holds the buzzer longest takes the round,
// and everyone pays what they held. All rules as pure functions.
import { z } from "zod";

export const COUNTDOWN_MS = 5000;
// A press sent in the last moment of the countdown may arrive a little after the clock has started.
export const GRACE_MS = 1500;
export const MAX_PLAYERS = 8;
export const DEFAULT_ROUNDS = 16;
export const DEFAULT_MINUTES = 10;

export type TimePlayer = { id: string; name: string; token: string; remainingMs: number; wins: number };
export type RoundResult = { times: Record<string, number>; winnerId: string | null };
export type TimeState = {
    rounds: number;
    poolMs: number;
    showWinner: boolean;
    players: TimePlayer[];
    // The running round; the clock starts at startsAt (milliseconds since 1970, server time).
    current: { startsAt: number; holding: string[]; times: Record<string, number> } | null;
    history: RoundResult[];
    // The last round had not a single press and was not counted.
    voided: boolean;
    finished: boolean;
};

const name = z.string().trim().min(1).max(20);
export const hostActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("start"), round: z.number().int().min(1) }),
    z.object({ type: z.literal("cancel") }),
    z.object({ type: z.literal("tick") }),
    z.object({ type: z.literal("release-player"), playerId: z.string() }),
    z.object({ type: z.literal("undo"), round: z.number().int().min(1) }),
    z.object({ type: z.literal("add"), name }),
    z.object({ type: z.literal("remove"), playerId: z.string() }),
    z.object({
        type: z.literal("adjust"),
        playerId: z.string(),
        remainingMs: z.number().int().min(0).max(36_000_000),
        wins: z.number().int().min(0).max(1000),
    }),
    z.object({ type: z.literal("settings"), rounds: z.number().int().min(1).max(100), showWinner: z.boolean() }),
    z.object({ type: z.literal("finish") }),
    z.object({ type: z.literal("resume") }),
]);
export const playerActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("join"), name }),
    z.object({ type: z.literal("press"), round: z.number().int().min(1) }),
    z.object({ type: z.literal("release"), round: z.number().int().min(1), ms: z.number().int().max(36_000_000) }),
]);
export type HostAction = z.infer<typeof hostActionSchema>;
export type PlayerAction = z.infer<typeof playerActionSchema>;

export class TimeRuleError extends Error {}

export function createTimeState(rounds: number, minutes: number): TimeState {
    return {
        rounds,
        poolMs: minutes * 60_000,
        showWinner: true,
        players: [],
        current: null,
        history: [],
        voided: false,
        finished: false,
    };
}

export const roundNumber = (state: TimeState) => state.history.length + 1;
const tenths = (ms: number) => Math.round(ms / 100) * 100;

function finishRound(state: TimeState): TimeState {
    const times = state.current!.times;
    const entries = Object.entries(times);
    if (entries.length === 0) return { ...state, current: null, voided: true };
    const best = Math.max(...entries.map(([, ms]) => ms));
    const leaders = entries.filter(([, ms]) => ms === best);
    // Exactly the same time: nobody takes the round.
    const winnerId = leaders.length === 1 ? leaders[0][0] : null;
    const history = [...state.history, { times, winnerId }];
    return {
        ...state,
        current: null,
        voided: false,
        history,
        finished: history.length >= state.rounds,
        players: state.players.map((player) => ({
            ...player,
            remainingMs: Math.max(0, player.remainingMs - (times[player.id] ?? 0)),
            wins: player.wins + (player.id === winnerId ? 1 : 0),
        })),
    };
}

// What happens by time passing: empty pools let go, and a round without anyone holding ends.
export function settle(state: TimeState, now: number): TimeState {
    const { current } = state;
    if (!current) return state;
    const elapsed = now - current.startsAt;
    const empty = state.players.filter(
        (player) => current.holding.includes(player.id) && elapsed >= player.remainingMs,
    );
    let next = state;
    if (empty.length > 0)
        next = {
            ...state,
            current: {
                ...current,
                holding: current.holding.filter((id) => !empty.some((player) => player.id === id)),
                times: { ...current.times, ...Object.fromEntries(empty.map((p) => [p.id, p.remainingMs])) },
            },
        };
    return elapsed >= GRACE_MS && next.current!.holding.length === 0 ? finishRound(next) : next;
}

function letGo(state: TimeState, playerId: string, ms: number): TimeState {
    const current = state.current!;
    const player = state.players.find((item) => item.id === playerId)!;
    const counted = ms > 0 ? Math.min(Math.max(100, tenths(ms)), player.remainingMs) : 0;
    return {
        ...state,
        current: {
            ...current,
            holding: current.holding.filter((id) => id !== playerId),
            times: counted > 0 ? { ...current.times, [playerId]: counted } : current.times,
        },
    };
}

function without(times: Record<string, number>, id: string) {
    return Object.fromEntries(Object.entries(times).filter(([key]) => key !== id));
}

function newPlayer(state: TimeState, playerName: string, id: string, token: string): TimeState {
    if (state.players.length >= MAX_PLAYERS) throw new TimeRuleError(`Es sind schon ${MAX_PLAYERS} Spieler dabei.`);
    const player = { id, name: playerName, token, remainingMs: state.poolMs, wins: 0 };
    return { ...state, players: [...state.players, player] };
}

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase("de") === b.trim().toLocaleLowerCase("de");

export function applyHostAction(input: TimeState, action: HostAction, now: number, newId: () => string): TimeState {
    const state = settle(input, now);
    switch (action.type) {
        case "start":
            // A second click or an old page: that round is running or done.
            if (state.current || state.finished || action.round !== roundNumber(state)) return state;
            if (state.players.length === 0) throw new TimeRuleError("Es ist noch niemand dabei.");
            return { ...state, voided: false, current: { startsAt: now + COUNTDOWN_MS, holding: [], times: {} } };
        case "cancel":
            return state.current ? { ...state, current: null } : state;
        case "tick":
            return state;
        case "release-player":
            if (!state.current?.holding.includes(action.playerId)) return state;
            return settle(letGo(state, action.playerId, now - state.current.startsAt), now);
        case "undo": {
            const last = state.history.at(-1);
            if (state.current || !last || action.round !== state.history.length) return state;
            return {
                ...state,
                history: state.history.slice(0, -1),
                voided: false,
                finished: false,
                players: state.players.map((player) => ({
                    ...player,
                    remainingMs: player.remainingMs + (last.times[player.id] ?? 0),
                    wins: Math.max(0, player.wins - (player.id === last.winnerId ? 1 : 0)),
                })),
            };
        }
        case "add":
            if (state.players.some((player) => sameName(player.name, action.name))) return state;
            // No token yet: the phone that joins with this name takes the seat.
            return newPlayer(state, action.name, newId(), "");
        case "remove": {
            const players = state.players.filter((player) => player.id !== action.playerId);
            const current = state.current && {
                ...state.current,
                holding: state.current.holding.filter((id) => id !== action.playerId),
                times: without(state.current.times, action.playerId),
            };
            return settle({ ...state, players, current }, now);
        }
        case "adjust":
            return {
                ...state,
                players: state.players.map((player) =>
                    player.id === action.playerId
                        ? { ...player, remainingMs: action.remainingMs, wins: action.wins }
                        : player,
                ),
            };
        case "settings":
            return {
                ...state,
                rounds: action.rounds,
                showWinner: action.showWinner,
                finished: state.history.length >= action.rounds,
            };
        case "finish":
            return { ...state, current: null, finished: true };
        case "resume":
            return { ...state, finished: state.history.length >= state.rounds };
    }
}

export function applyPlayerAction(
    input: TimeState,
    token: string,
    action: PlayerAction,
    now: number,
    newId: () => string,
): TimeState {
    const state = settle(input, now);
    if (action.type === "join") {
        const seat = state.players.find((player) => sameName(player.name, action.name));
        // The same name again is the same person on a new or reloaded phone.
        if (seat)
            return seat.token === token
                ? state
                : { ...state, players: state.players.map((p) => (p === seat ? { ...p, token } : p)) };
        return newPlayer(state, action.name, newId(), token);
    }
    const player = state.players.find((item) => item.token === token);
    if (!player) throw new TimeRuleError("Bitte tritt noch einmal bei.");
    const { current } = state;
    if (!current || action.round !== roundNumber(state) || player.id in current.times) return state;
    const holding = current.holding.includes(player.id);
    if (action.type === "press") {
        if (holding || player.remainingMs <= 0 || now >= current.startsAt + GRACE_MS) return state;
        return { ...state, current: { ...current, holding: [...current.holding, player.id] } };
    }
    // The phone measures the time, so a slow network costs nothing. The press may have been lost.
    const ms = Math.min(action.ms, now - current.startsAt + 1000);
    if (!holding && ms <= 0) return state;
    return settle(letGo(state, player.id, ms), now);
}

export function champions(state: TimeState) {
    const best = Math.max(0, ...state.players.map((player) => player.wins));
    return best === 0 ? [] : state.players.filter((player) => player.wins === best).map((player) => player.name);
}

const longest = (result: RoundResult) => Math.max(...Object.values(result.times));
const nameOf = (state: TimeState, id: string | null) => state.players.find((player) => player.id === id)?.name ?? null;

// The shared screen: the clock, and after the last buzzer the longest time.
export function toTimeScreen(title: string, revision: number, state: TimeState, now: number) {
    const last = state.history.at(-1);
    return {
        title,
        revision,
        serverNow: now,
        round: state.current ? roundNumber(state) : state.history.length,
        rounds: state.rounds,
        startsAt: state.current?.startsAt ?? null,
        names: state.players.map((player) => player.name),
        voided: state.voided,
        result:
            last && !state.current
                ? { ms: longest(last), winner: state.showWinner ? nameOf(state, last.winnerId) : null }
                : null,
        finished: state.finished,
        champions: state.finished ? champions(state) : [],
    };
}
export type TimeScreen = ReturnType<typeof toTimeScreen>;

// A phone learns about its own seat only.
export function toPlayerView(revision: number, state: TimeState, token: string, now: number) {
    const you = state.players.find((player) => player.token === token && token !== "");
    const last = state.history.at(-1);
    return {
        revision,
        serverNow: now,
        round: roundNumber(state),
        rounds: state.rounds,
        startsAt: state.current?.startsAt ?? null,
        voided: state.voided,
        finished: state.finished,
        you: you
            ? {
                  name: you.name,
                  remainingMs: you.remainingMs,
                  wins: you.wins,
                  holding: state.current?.holding.includes(you.id) ?? false,
                  released: Boolean(state.current && you.id in state.current.times),
                  lastMs: state.current || !last ? null : (last.times[you.id] ?? 0),
                  wonLast: !state.current && last?.winnerId === you.id,
                  champion: state.finished && champions(state).includes(you.name),
              }
            : null,
    };
}
export type PlayerView = ReturnType<typeof toPlayerView>;

export function toHostView(revision: number, state: TimeState, now: number) {
    return {
        revision,
        serverNow: now,
        ...state,
        players: state.players.map(({ token, ...player }) => ({ ...player, connected: token !== "" })),
    };
}
export type HostView = ReturnType<typeof toHostView>;

export function formatTime(ms: number) {
    const total = Math.max(0, Math.floor(ms / 100));
    const minutes = Math.floor(total / 600);
    const seconds = Math.floor((total % 600) / 10);
    return `${minutes}:${String(seconds).padStart(2, "0")},${total % 10}`;
}
