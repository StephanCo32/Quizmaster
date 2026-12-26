// "Rangelei": one after the other, Players put an entry from a shared selection into a ranking: above,
// below or between those that lie there. A wrong place costs a life; the last one with lives wins.
// All rules as pure functions.
import { z } from "zod";

export const MAX_PLAYERS = 8;
export const DEFAULT_SETTINGS = { lives: 3, seconds: 60, offered: 8, reveal: false, repeat: false };
export const TIME_STEP = 15;

export type Settings = typeof DEFAULT_SETTINGS;
export type Player = { id: string; name: string; token: string; lives: number; out: boolean };
export type Entry = { id: string; name: string; value: number };
export type List = {
    id: string;
    title: string;
    // What stands at the two ends of the ranking, such as "mehr" and "weniger".
    top: string;
    bottom: string;
    unit: string;
    source: string;
    entries: Entry[];
};
export type Turn = {
    number: number;
    playerId: string;
    // What the Player has tapped so far; the TV shows it, and it counts when the time runs out.
    entryId: string | null;
    slot: number | null;
    locked: boolean;
    // null when there is no time limit, while paused and once locked.
    endsAt: number | null;
    pausedLeft: number | null;
};
export type Result = { entryId: string | null; slot: number | null; right: boolean; timeout: boolean };
type Board = { ranking: string[]; offered: string[]; reserve: string[] };
export type Round = Board & {
    list: List;
    turn: Turn;
    result: Result | null;
    over: boolean;
    // What a resolved turn changed, to take it back.
    before: (Board & { lives: Record<string, number> }) | null;
};
export type RangeleiState = { settings: Settings; players: Player[]; rounds: number; round: Round | null };

export const settingsSchema = z.object({
    lives: z.number().int().min(1).max(9),
    // 0: no time limit.
    seconds: z.number().int().min(0).max(600),
    offered: z.number().int().min(4).max(12),
    reveal: z.boolean(),
    repeat: z.boolean(),
});
const turn = z.number().int().min(1);
const entryId = z.string().max(40);
const slot = z.number().int().min(0).max(500);
export const hostActionSchema = z.discriminatedUnion("type", [
    // number: the round to open, so that a double tap starts one.
    z.object({ type: z.literal("start"), number: turn, listId: z.string().uuid() }),
    // For a Player whose phone is away.
    z.object({ type: z.literal("lock"), turn, entryId, slot }),
    z.object({ type: z.literal("unlock"), turn }),
    z.object({ type: z.literal("resolve"), turn }),
    z.object({ type: z.literal("next"), turn }),
    z.object({ type: z.literal("skip"), turn }),
    z.object({ type: z.literal("undo"), turn }),
    z.object({ type: z.literal("pause"), paused: z.boolean() }),
    z.object({ type: z.literal("finish") }),
    z.object({ type: z.literal("lives"), playerId: z.string(), lives: z.number().int().min(0).max(9) }),
    z.object({ type: z.literal("set-out"), playerId: z.string(), out: z.boolean() }),
    z.object({ type: z.literal("settings"), settings: settingsSchema }),
]);
export const playerActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("join"), name: z.string().trim().min(1).max(30) }),
    z.object({ type: z.literal("choose"), turn, entryId: entryId.nullable(), slot: slot.nullable() }),
    z.object({ type: z.literal("lock"), turn, entryId, slot }),
]);
export type HostAction = z.infer<typeof hostActionSchema>;
export type PlayerAction = z.infer<typeof playerActionSchema>;

export class RangeleiRuleError extends Error {}

export const createRangeleiState = (settings: Partial<Settings> = {}): RangeleiState => ({
    settings: { ...DEFAULT_SETTINGS, ...settings },
    players: [],
    rounds: 0,
    round: null,
});

const alive = (players: Player[]) => players.filter((p) => !p.out && p.lives > 0);
const valueOf = (list: List, id: string) => list.entries.find((entry) => entry.id === id)!.value;

// Highest first; equal values may lie either way round.
export function fits(list: List, ranking: string[], id: string, at: number) {
    if (at < 0 || at > ranking.length) return false;
    const value = valueOf(list, id);
    const above = at === 0 || valueOf(list, ranking[at - 1]) >= value;
    return above && (at === ranking.length || value >= valueOf(list, ranking[at]));
}

function shuffle<T>(items: T[], random: () => number) {
    const next = [...items];
    for (let i = next.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [next[i], next[j]] = [next[j], next[i]];
    }
    return next;
}

function newTurn(state: RangeleiState, number: number, playerId: string, now: number): Turn {
    const { seconds } = state.settings;
    const endsAt = seconds ? now + seconds * 1000 : null;
    return { number, playerId, entryId: null, slot: null, locked: false, endsAt, pausedLeft: null };
}

// The next one with lives after this Player, in the order they sat down.
function following(players: Player[], playerId: string) {
    const from = players.findIndex((p) => p.id === playerId);
    const order = [...players.slice(from + 1), ...players.slice(0, from + 1)];
    return alive(order)[0] ?? null;
}

const isOver = (players: Player[], offered: string[]) =>
    offered.length === 0 || alive(players).length < Math.min(2, players.filter((p) => !p.out).length || 1);

// A wrong or missing answer costs a life; a right one stays, and the reserve fills the gap.
function judge(state: RangeleiState, entry: string | null, at: number | null, timeout: boolean): RangeleiState {
    const round = state.round!;
    const right = entry !== null && at !== null && fits(round.list, round.ranking, entry, at);
    const before = {
        ranking: round.ranking,
        offered: round.offered,
        reserve: round.reserve,
        lives: Object.fromEntries(state.players.map((p) => [p.id, p.lives])),
    };
    let { ranking, offered, reserve } = round;
    let players = state.players;
    if (right) {
        ranking = [...ranking.slice(0, at), entry, ...ranking.slice(at)];
        const [fill, ...rest] = reserve;
        offered = offered.flatMap((id) => (id !== entry ? [id] : fill === undefined ? [] : [fill]));
        reserve = rest;
    } else {
        players = players.map((p) => (p.id === round.turn.playerId ? { ...p, lives: Math.max(0, p.lives - 1) } : p));
    }
    return {
        ...state,
        players,
        round: {
            ...round,
            ranking,
            offered,
            reserve,
            before,
            turn: { ...round.turn, locked: true, endsAt: null, pausedLeft: null },
            result: { entryId: entry, slot: at, right, timeout },
            over: isOver(players, offered),
        },
    };
}

// What happens by time passing: what was tapped is locked in; without it, a life is gone.
export function settle(state: RangeleiState, now: number): RangeleiState {
    const round = state.round;
    const current = round?.turn;
    if (!round || !current || round.result || current.locked || current.endsAt === null || now < current.endsAt)
        return state;
    if (current.entryId === null || current.slot === null) return judge(state, null, null, true);
    return { ...state, round: { ...round, turn: { ...current, locked: true, endsAt: null } } };
}

// The Player whose turn it is may still tap and lock.
const open = (round: Round | null, number: number) =>
    round && !round.over && !round.result && !round.turn.locked && round.turn.number === number ? round : null;

function lock(state: RangeleiState, number: number, entry: string, at: number): RangeleiState {
    const round = open(state.round, number);
    if (!round || !round.offered.includes(entry) || at > round.ranking.length) return state;
    const next = { ...round.turn, entryId: entry, slot: at, locked: true, endsAt: null, pausedLeft: null };
    return { ...state, round: { ...round, turn: next } };
}

export function applyHostAction(
    before: RangeleiState,
    action: HostAction,
    now: number,
    list?: List,
    random: () => number = Math.random,
): RangeleiState {
    const state = settle(before, now);
    const round = state.round;
    switch (action.type) {
        case "start": {
            if (action.number !== state.rounds + 1) return state;
            if (round && !round.over) throw new RangeleiRuleError("Erst die laufende Runde beenden.");
            if (!list || list.entries.length < 3) throw new RangeleiRuleError("Diese Liste ist zu kurz.");
            const players = state.players.map((p) => ({ ...p, lives: state.settings.lives }));
            const playing = alive(players);
            if (!playing.length) throw new RangeleiRuleError("Es spielt noch niemand mit.");
            const [first, ...rest] = shuffle(
                list.entries.map((entry) => entry.id),
                random,
            );
            // Somebody else begins each round.
            const starter = playing[(action.number - 1) % playing.length];
            return {
                ...state,
                players,
                rounds: action.number,
                round: {
                    list,
                    ranking: [first],
                    offered: rest.slice(0, state.settings.offered),
                    reserve: rest.slice(state.settings.offered),
                    turn: newTurn(state, 1, starter.id, now),
                    result: null,
                    over: false,
                    before: null,
                },
            };
        }
        case "lock":
            return lock(state, action.turn, action.entryId, action.slot);
        case "unlock": {
            if (!round || round.result || !round.turn.locked || round.turn.number !== action.turn) return state;
            const fresh = newTurn(state, round.turn.number, round.turn.playerId, now);
            return {
                ...state,
                round: { ...round, turn: { ...fresh, entryId: round.turn.entryId, slot: round.turn.slot } },
            };
        }
        case "resolve": {
            const current = round?.turn;
            if (!current || round.result || !current.locked || current.number !== action.turn) return state;
            return judge(state, current.entryId, current.slot, false);
        }
        case "next": {
            if (!round?.result || round.over || round.turn.number !== action.turn) return state;
            const player = following(state.players, round.turn.playerId);
            if (!player) return state;
            const next = newTurn(state, round.turn.number + 1, player.id, now);
            return { ...state, round: { ...round, turn: next, result: null, before: null } };
        }
        case "skip": {
            if (!round || round.over || round.result || round.turn.number !== action.turn) return state;
            const player = following(state.players, round.turn.playerId);
            if (!player) return state;
            return { ...state, round: { ...round, turn: newTurn(state, round.turn.number + 1, player.id, now) } };
        }
        case "undo": {
            if (!round?.result || !round.before || round.turn.number !== action.turn) return state;
            const { lives, ...board } = round.before;
            return {
                ...state,
                players: state.players.map((p) => ({ ...p, lives: lives[p.id] ?? p.lives })),
                round: {
                    ...round,
                    ...board,
                    turn: newTurn(state, round.turn.number, round.turn.playerId, now),
                    result: null,
                    before: null,
                    over: false,
                },
            };
        }
        case "pause": {
            if (!round || round.result || round.turn.locked) return state;
            const current = round.turn;
            if (action.paused) {
                if (current.endsAt === null) return state;
                const next = { ...current, endsAt: null, pausedLeft: current.endsAt - now };
                return { ...state, round: { ...round, turn: next } };
            }
            if (current.pausedLeft === null) return state;
            const next = { ...current, endsAt: now + Math.max(3000, current.pausedLeft), pausedLeft: null };
            return { ...state, round: { ...round, turn: next } };
        }
        case "finish":
            return { ...state, round: null };
        case "lives":
            return refresh({
                ...state,
                players: state.players.map((p) => (p.id === action.playerId ? { ...p, lives: action.lives } : p)),
            });
        case "set-out": {
            const next = refresh({
                ...state,
                players: state.players.map((p) => (p.id === action.playerId ? { ...p, out: action.out } : p)),
            });
            const current = next.round;
            if (!action.out || !current || current.over || current.result) return next;
            if (current.turn.playerId !== action.playerId) return next;
            const player = following(next.players, action.playerId);
            if (!player) return next;
            const fresh = newTurn(next, current.turn.number + 1, player.id, now);
            return { ...next, round: { ...current, turn: fresh } };
        }
        case "settings": {
            const settings = action.settings;
            const current = round?.turn;
            // A longer or shorter time also reaches the clock that is running.
            const more = (settings.seconds - state.settings.seconds) * 1000;
            if (!round || !current || !more || current.locked || round.result) return { ...state, settings };
            const endsAt = !settings.seconds
                ? null
                : current.endsAt !== null
                  ? Math.max(now + 3000, current.endsAt + more)
                  : current.pausedLeft === null
                    ? now + settings.seconds * 1000
                    : null;
            const pausedLeft =
                !settings.seconds || current.pausedLeft === null ? null : Math.max(3000, current.pausedLeft + more);
            return { ...state, settings, round: { ...round, turn: { ...current, endsAt, pausedLeft } } };
        }
    }
}

// Changed lives or seats may end a round, or bring it back.
function refresh(state: RangeleiState): RangeleiState {
    const round = state.round;
    if (!round) return state;
    return { ...state, round: { ...round, over: isOver(state.players, round.offered) } };
}

export function applyPlayerAction(
    before: RangeleiState,
    token: string,
    action: PlayerAction,
    now: number,
    newId: () => string,
): RangeleiState {
    const state = settle(before, now);
    const player = state.players.find((item) => item.token === token);
    if (action.type === "join") {
        if (player) return state;
        // A new phone with the same name takes over the seat and its lives.
        const same = state.players.find((item) => item.name.toLowerCase() === action.name.toLowerCase());
        if (same) return { ...state, players: state.players.map((p) => (p === same ? { ...p, token } : p)) };
        if (state.players.length >= MAX_PLAYERS) throw new RangeleiRuleError("Das Spiel ist voll.");
        // Whoever comes into a running round watches it and plays from the next one.
        const lives = state.round && !state.round.over ? 0 : state.settings.lives;
        return { ...state, players: [...state.players, { id: newId(), name: action.name, token, lives, out: false }] };
    }
    const round = open(state.round, action.turn);
    if (!player || !round || round.turn.playerId !== player.id) return state;
    if (action.type === "lock") return lock(state, action.turn, action.entryId, action.slot);
    if (action.entryId !== null && !round.offered.includes(action.entryId)) return state;
    const at = action.slot !== null && action.slot > round.ranking.length ? null : action.slot;
    if (round.turn.entryId === action.entryId && round.turn.slot === at) return state;
    return { ...state, round: { ...round, turn: { ...round.turn, entryId: action.entryId, slot: at } } };
}

export const formatValue = (value: number, unit: string) =>
    // Years keep their four digits together: grouping starts at 10.000.
    `${value.toLocaleString("de-DE", { maximumFractionDigits: 3, useGrouping: "min2" })}${unit ? ` ${unit}` : ""}`;

// Who has the most lives when the round is over; several may share that.
export function winners(players: { name: string; lives: number; out: boolean }[]) {
    const playing = players.filter((p) => !p.out && p.lives > 0);
    const best = Math.max(0, ...playing.map((p) => p.lives));
    return playing.filter((p) => p.lives === best).map((p) => p.name);
}

// What everybody may see of the round: values only when the Host uncovers them.
function publicRound(state: RangeleiState) {
    const round = state.round;
    if (!round) return null;
    const { list, turn: current, result } = round;
    const entry = (id: string) => list.entries.find((item) => item.id === id)!;
    const show = state.settings.reveal;
    const card = (id: string, mark: "" | "asked" | "right" | "wrong") => ({
        id,
        name: entry(id).name,
        value: show && mark !== "asked" && mark !== "wrong" ? formatValue(entry(id).value, list.unit) : null,
        mark,
    });
    const rows = round.ranking.map((id) => card(id, result?.right && result.entryId === id ? "right" : ""));
    // A locked or wrong entry lies where the Player put it until the next turn.
    if (!result && current.locked && current.entryId !== null)
        rows.splice(current.slot!, 0, card(current.entryId, "asked"));
    if (result && !result.right && result.entryId !== null) rows.splice(result.slot!, 0, card(result.entryId, "wrong"));
    return {
        number: state.rounds,
        title: list.title,
        top: list.top,
        bottom: list.bottom,
        ranking: rows,
        // Where a new entry can go, counted without a card that is only lying there.
        places: round.ranking.length,
        offered: round.offered.map((id) => ({ id, name: entry(id).name })),
        reserve: round.reserve.length,
        turn: {
            number: current.number,
            playerId: current.playerId,
            player: state.players.find((p) => p.id === current.playerId)?.name ?? "?",
            entryId: current.entryId,
            entry: current.entryId ? entry(current.entryId).name : null,
            slot: current.slot,
            locked: current.locked,
            endsAt: current.endsAt,
            pausedLeft: current.pausedLeft,
        },
        result: result && {
            right: result.right,
            timeout: result.timeout,
            entry: result.entryId ? entry(result.entryId).name : null,
        },
        over: round.over,
    };
}
export type PublicRound = NonNullable<ReturnType<typeof publicRound>>;

const publicPlayers = (players: Player[]) => players.map(({ id, name, lives, out }) => ({ id, name, lives, out }));

export function toRangeleiScreen(title: string, revision: number, before: RangeleiState, now: number) {
    const state = settle(before, now);
    return {
        title,
        revision,
        serverNow: now,
        lives: state.settings.lives,
        players: publicPlayers(state.players).filter((p) => !p.out),
        round: publicRound(state),
    };
}
export type RangeleiScreen = ReturnType<typeof toRangeleiScreen>;

export function toPlayerView(revision: number, before: RangeleiState, token: string, now: number) {
    const state = settle(before, now);
    const player = state.players.find((item) => item.token === token);
    return {
        revision,
        serverNow: now,
        lives: state.settings.lives,
        round: publicRound(state),
        winners: state.round?.over ? winners(state.players) : null,
        you: player ? { id: player.id, name: player.name, lives: player.lives, out: player.out } : null,
    };
}
export type PlayerView = ReturnType<typeof toPlayerView>;

export function toHostView(revision: number, before: RangeleiState, now: number) {
    const state = settle(before, now);
    return { revision, serverNow: now, ...state, players: publicPlayers(state.players) };
}
export type HostView = ReturnType<typeof toHostView>;
