import { z } from "zod";

// Wall Go: move a piece up to two squares, build one wall beside it,
// and when no square is shared any more, the biggest territory wins.
export const SIZE = 7;
export const MAX_SEATS = 4;
export const SIDES = ["n", "e", "s", "w"] as const;
export type Side = (typeof SIDES)[number];

// "auto" is as in the show: once each with three or four, never with two.
export type Settings = { seconds: number; breaks: "auto" | 0 | 1 | 2 | 3 };
export const DEFAULT_SETTINGS: Settings = { seconds: 90, breaks: "auto" };
export const breaksSchema = z.union([z.literal("auto"), z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
export const BREAK_CHOICES: { value: Settings["breaks"]; label: string }[] = [
    { value: "auto", label: "Wie in der Show (ab 3 Spielern 1×)" },
    { value: 0, label: "Aus" },
    { value: 1, label: "1× pro Person" },
    { value: 2, label: "2× pro Person" },
    { value: 3, label: "3× pro Person" },
];

// `color` is what somebody has picked; without it they get the first one that is free.
export type Player = { id: string; token: string; name: string; out: boolean; color?: number };
export const COLOR_NAMES = ["Sand", "Weiß", "Ziegelrot", "Taubenblau", "Moosgrün", "Senfgelb", "Pflaume", "Rosé"];
export type Piece = { id: string; owner: string; at: number };
// A wall stands between two neighbouring squares and remembers who built it.
export type Walls = Record<string, string>;
export type Turn = { number: number; playerId: string; endsAt: number | null; pausedLeft: number | null };
export type Game = {
    number: number;
    phase: "placing" | "moving" | "over";
    // Who plays this game, in turn order; also decides the colour.
    seats: string[];
    pieces: Piece[];
    walls: Walls;
    // Who may still tear a wall down, one entry per time.
    breakers: string[];
    // Who still has to place a piece, one entry per piece.
    queue: string[];
    turn: Turn;
    // Turns in a row that ran out without anybody doing anything.
    idle: number;
    aborted: boolean;
    // What happened last, to be shown on the board: `broke` is the wall that was torn down.
    last: {
        playerId: string;
        pieceId: string;
        from: number;
        to: number;
        wall: string | null;
        broke: string | null;
    } | null;
};
export type WallState = {
    settings: Settings;
    players: Player[];
    games: number;
    game: Game | null;
    // Opened from a phone, without a Host: whoever came first starts it, and nobody watches.
    open?: boolean;
    // Whoever opened it has ended it: the code is gone and every phone goes home.
    closed?: boolean;
};

export class WallRuleError extends Error {}

export const createWallState = (settings: Partial<Settings> = {}): WallState => ({
    settings: { ...DEFAULT_SETTINGS, ...settings },
    players: [],
    games: 0,
    game: null,
});

export const rowOf = (cell: number) => Math.floor(cell / SIZE);
export const colOf = (cell: number) => cell % SIZE;

export function neighbour(cell: number, side: Side): number | null {
    const row = rowOf(cell) + (side === "s" ? 1 : side === "n" ? -1 : 0);
    const col = colOf(cell) + (side === "e" ? 1 : side === "w" ? -1 : 0);
    return row < 0 || col < 0 || row >= SIZE || col >= SIZE ? null : row * SIZE + col;
}

export const edgeKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;

// The sides of a square on which a wall can still be built. The rim of the board is a wall already.
export const openSides = (walls: Walls, cell: number) =>
    SIDES.filter((side) => {
        const next = neighbour(cell, side);
        return next !== null && !walls[edgeKey(cell, next)];
    });
export const walledSides = (walls: Walls, cell: number) =>
    SIDES.filter((side) => {
        const next = neighbour(cell, side);
        return next !== null && Boolean(walls[edgeKey(cell, next)]);
    });

export function without(walls: Walls, cell: number, side: Side): Walls {
    const next = neighbour(cell, side);
    if (next === null) return walls;
    const rest = { ...walls };
    delete rest[edgeKey(cell, next)];
    return rest;
}

// Where a piece can stand after at most two steps: no walls crossed, no pieces passed.
export function destinations(pieces: Piece[], walls: Walls, piece: Piece): number[] {
    const taken = new Set(pieces.filter((p) => p.id !== piece.id).map((p) => p.at));
    let edge = [piece.at];
    const seen = new Set(edge);
    for (let step = 0; step < 2; step++) {
        edge = edge.flatMap((cell) =>
            openSides(walls, cell)
                .map((side) => neighbour(cell, side)!)
                .filter((next) => !taken.has(next) && !seen.has(next) && seen.add(next)),
        );
    }
    return [...seen];
}

const isOut = (players: Player[], id: string) => players.find((p) => p.id === id)?.out ?? true;
export const activeSeats = (players: Player[], game: Game) => game.seats.filter((id) => !isOut(players, id));

export type Region = { cells: number[]; owners: string[] };

// The board cut up by the walls, with whose pieces stand in each part.
export function regions(players: Player[], game: Game): Region[] {
    const seen = new Set<number>();
    const found: Region[] = [];
    for (let start = 0; start < SIZE * SIZE; start++) {
        if (seen.has(start)) continue;
        seen.add(start);
        const cells = [start];
        for (let i = 0; i < cells.length; i++)
            for (const side of openSides(game.walls, cells[i])) {
                const next = neighbour(cells[i], side)!;
                if (!seen.has(next)) {
                    seen.add(next);
                    cells.push(next);
                }
            }
        const owners = [
            ...new Set(game.pieces.filter((p) => !isOut(players, p.owner) && cells.includes(p.at)).map((p) => p.owner)),
        ];
        found.push({ cells, owners });
    }
    return found;
}

// What the planned turn would newly give to someone: one entry for each territory it completes, with the
// squares that do not belong to that player yet.
export function gains(
    players: Player[],
    game: Game,
    plan: { pieceId: string; to: number; side: Side; breakSide: Side | null },
): { owner: string; cells: number[] }[] {
    const piece = game.pieces.find((p) => p.id === plan.pieceId);
    const next = neighbour(plan.to, plan.side);
    if (!piece || next === null) return [];
    const walls = plan.breakSide ? without(game.walls, piece.at, plan.breakSide) : { ...game.walls };
    const after = {
        ...game,
        walls: { ...walls, [edgeKey(plan.to, next)]: piece.owner },
        pieces: game.pieces.map((p) => (p.id === piece.id ? { ...p, at: plan.to } : p)),
    };
    const held = new Map<number, string>();
    // Without a single wall the board belongs to nobody yet.
    if (Object.keys(game.walls).length)
        for (const part of regions(players, game))
            if (part.owners.length === 1) for (const cell of part.cells) held.set(cell, part.owners[0]);
    return regions(players, after).flatMap(({ cells, owners }) => {
        if (owners.length !== 1) return [];
        const fresh = cells.filter((cell) => held.get(cell) !== owners[0]).sort((a, b) => a - b);
        return fresh.length ? [{ owner: owners[0], cells: fresh }] : [];
    });
}

export type Score = { playerId: string; total: number; largest: number };

export function scores(players: Player[], game: Game): Score[] {
    const parts = regions(players, game);
    return game.seats.map((playerId) => {
        const own = parts.filter((part) => part.owners.length === 1 && part.owners[0] === playerId);
        const sizes = own.map((part) => part.cells.length);
        return { playerId, total: sizes.reduce((sum, size) => sum + size, 0), largest: Math.max(0, ...sizes) };
    });
}

// Most squares; level on that, the biggest single territory; still level, they share.
export function winners(players: Player[], game: Game): string[] {
    if (game.phase !== "over" || game.aborted) return [];
    const list = scores(players, game).filter((score) => !isOut(players, score.playerId));
    const best = list.sort((a, b) => b.total - a.total || b.largest - a.largest)[0];
    return best ? list.filter((s) => s.total === best.total && s.largest === best.largest).map((s) => s.playerId) : [];
}

const separated = (players: Player[], game: Game) => regions(players, game).every((part) => part.owners.length <= 1);

export function canMove(game: Game, playerId: string) {
    return game.pieces.some(
        (piece) =>
            piece.owner === playerId &&
            destinations(game.pieces, game.walls, piece).some((cell) => openSides(game.walls, cell).length > 0),
    );
}
export const canBreak = (game: Game, playerId: string) =>
    game.breakers.includes(playerId) &&
    game.pieces.some((piece) => piece.owner === playerId && walledSides(game.walls, piece.at).length > 0);

const clock = (settings: Settings, now: number) => (settings.seconds ? now + settings.seconds * 1000 : null);

// Whose turn comes after this one; whoever cannot do anything is passed over.
function advance(state: WallState, game: Game, now: number): WallState {
    const over = (changed: Game): WallState => ({
        ...state,
        game: { ...changed, phase: "over", turn: { ...changed.turn, endsAt: null, pausedLeft: null } },
    });
    const active = activeSeats(state.players, game);
    if (active.length < 2) return over(game);
    const turn = (playerId: string): Turn => ({
        number: game.turn.number + 1,
        playerId,
        endsAt: clock(state.settings, now),
        pausedLeft: null,
    });
    const queue = game.queue.filter((id) => !isOut(state.players, id));
    if (queue.length) return { ...state, game: { ...game, turn: turn(queue[0]) } };
    if (separated(state.players, game)) return over(game);
    const from = game.seats.indexOf(game.turn.playerId);
    // After the last piece is placed, the first seat moves first.
    const start = game.phase === "placing" ? 0 : from + 1;
    for (let step = 0; step < game.seats.length; step++) {
        const id = game.seats[(start + step) % game.seats.length];
        if (active.includes(id) && (canMove(game, id) || canBreak(game, id)))
            return { ...state, game: { ...game, phase: "moving", turn: turn(id) } };
    }
    return over(game);
}

// Who plays in which colour. A picked colour is kept; if two have picked it, whoever came first keeps it.
export function colorsOf(players: Omit<Player, "token">[], seats: string[]) {
    const colors: Record<string, number> = {};
    const taken = new Set<number>();
    for (const player of players)
        if (seats.includes(player.id) && player.color !== undefined && !taken.has(player.color)) {
            colors[player.id] = player.color;
            taken.add(player.color);
        }
    for (const id of seats)
        if (colors[id] === undefined) {
            colors[id] = COLOR_NAMES.findIndex((_, color) => !taken.has(color));
            taken.add(colors[id]);
        }
    return colors;
}

// Those who have a colour right now: who plays, or before the first game who will.
const colored = (players: Omit<Player, "token">[], game: Game | null) =>
    game?.seats ??
    players
        .filter((p) => !p.out)
        .map((p) => p.id)
        .slice(0, MAX_SEATS);

// Those who had to watch last time come first, and somebody else begins each game.
function seatsFor(state: WallState, number: number): string[] {
    const here = state.players.filter((p) => !p.out).map((p) => p.id);
    const before = state.game?.seats ?? [];
    const waiting = here.filter((id) => !before.includes(id));
    const seats = [...waiting, ...here.filter((id) => before.includes(id))].slice(0, MAX_SEATS);
    const shift = (number - 1) % Math.max(1, seats.length);
    return [...seats.slice(shift), ...seats.slice(0, shift)];
}

const breaksEach = (settings: Settings, seats: number) =>
    settings.breaks === "auto" ? (seats > 2 ? 1 : 0) : settings.breaks;

// With two, each has two pieces already standing crosswise and places two more.
const OPENING = [
    [8, 40],
    [12, 36],
];

export function startGame(state: WallState, now: number): WallState {
    const number = state.games + 1;
    const seats = seatsFor(state, number);
    if (seats.length < 2) throw new WallRuleError("Für Wall Go braucht es mindestens 2 Spieler.");
    const duel = seats.length === 2;
    const pieces = duel
        ? seats.flatMap((owner, seat) => OPENING[seat].map((at, i) => ({ id: `${owner}:${i}`, owner, at })))
        : [];
    const queue = [...seats, ...[...seats].reverse()];
    return {
        ...state,
        games: number,
        game: {
            number,
            phase: "placing",
            seats,
            pieces,
            walls: {},
            breakers: seats.flatMap((id) => Array<string>(breaksEach(state.settings, seats.length)).fill(id)),
            queue,
            turn: { number: 1, playerId: queue[0], endsAt: clock(state.settings, now), pausedLeft: null },
            idle: 0,
            aborted: false,
            last: null,
        },
    };
}

function place(state: WallState, cell: number, now: number): WallState {
    const game = state.game!;
    const owner = game.turn.playerId;
    if (game.pieces.some((p) => p.at === cell)) throw new WallRuleError("Da steht schon eine Figur.");
    const id = `${owner}:${game.pieces.filter((p) => p.owner === owner).length}`;
    const at = game.queue.indexOf(owner);
    const next = {
        ...game,
        pieces: [...game.pieces, { id, owner, at: cell }],
        queue: game.queue.filter((_, i) => i !== at),
        last: { playerId: owner, pieceId: id, from: cell, to: cell, wall: null, broke: null },
    };
    return advance(state, next, now);
}

export type Move = { pieceId: string; to: number; side: Side; breakSide?: Side | null };

function move(state: WallState, action: Move, now: number): WallState {
    const game = state.game!;
    const playerId = game.turn.playerId;
    const piece = game.pieces.find((p) => p.id === action.pieceId && p.owner === playerId);
    if (!piece) throw new WallRuleError("Das ist nicht deine Figur.");
    let { walls, breakers } = game;
    let broke: string | null = null;
    if (action.breakSide) {
        if (!breakers.includes(playerId) || !walledSides(walls, piece.at).includes(action.breakSide))
            throw new WallRuleError("Hier kannst du nichts einreißen.");
        broke = edgeKey(piece.at, neighbour(piece.at, action.breakSide)!);
        walls = without(walls, piece.at, action.breakSide);
        const used = breakers.indexOf(playerId);
        breakers = breakers.filter((_, i) => i !== used);
    }
    if (!destinations(game.pieces, walls, piece).includes(action.to))
        throw new WallRuleError("So weit kommt die Figur nicht.");
    if (!openSides(walls, action.to).includes(action.side)) throw new WallRuleError("Da kann keine Mauer hin.");
    const wall = edgeKey(action.to, neighbour(action.to, action.side)!);
    const next = {
        ...game,
        walls: { ...walls, [wall]: playerId },
        breakers,
        pieces: game.pieces.map((p) => (p.id === piece.id ? { ...p, at: action.to } : p)),
        last: { playerId, pieceId: piece.id, from: piece.at, to: action.to, wall, broke },
    };
    return advance(state, next, now);
}

// The clock has run out: a piece is placed by chance, or one of the own pieces gets a wall where it stands.
function onTimeout(state: WallState, now: number, random: () => number): WallState {
    const game = state.game!;
    const playerId = game.turn.playerId;
    const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
    const idle = game.idle + 1;
    let next: WallState;
    if (game.phase === "placing") {
        const free = [...Array(SIZE * SIZE).keys()].filter((cell) => !game.pieces.some((p) => p.at === cell));
        next = place(state, pick(free), now);
    } else {
        const able = game.pieces.filter((p) => p.owner === playerId && openSides(game.walls, p.at).length > 0);
        const piece = able.length ? pick(able) : null;
        next = piece
            ? move(state, { pieceId: piece.id, to: piece.at, side: pick(openSides(game.walls, piece.at)) }, now)
            : advance(state, game, now);
    }
    const after = next.game!;
    // Nobody has touched a phone for a whole round: the game is called off.
    if (idle >= activeSeats(state.players, game).length)
        return {
            ...next,
            game: {
                ...after,
                idle,
                phase: "over",
                aborted: true,
                turn: { ...after.turn, endsAt: null, pausedLeft: null },
            },
        };
    return { ...next, game: { ...after, idle } };
}

export function settle(state: WallState, now: number, random: () => number = Math.random): WallState {
    const game = state.game;
    if (!game || game.phase === "over" || game.turn.endsAt === null || now < game.turn.endsAt) return state;
    return onTimeout(state, now, random);
}

const running = (state: WallState, turn: number) =>
    state.game && state.game.phase !== "over" && state.game.turn.number === turn ? state.game : null;
const touched = (state: WallState): WallState => ({ ...state, game: { ...state.game!, idle: 0 } });

const turn = z.number().int().min(1);
const cell = z
    .number()
    .int()
    .min(0)
    .max(SIZE * SIZE - 1);
const side = z.enum(SIDES);

export const playerActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("join"), name: z.string().trim().min(1).max(30) }),
    z.object({ type: z.literal("place"), turn, cell }),
    z.object({
        type: z.literal("move"),
        turn,
        pieceId: z.string().max(80),
        to: cell,
        side,
        breakSide: side.nullable().optional(),
    }),
    // Only for somebody who could do nothing but tear a wall down and does not want to.
    z.object({ type: z.literal("pass"), turn }),
    // Picks a colour; only between games.
    z.object({
        type: z.literal("color"),
        color: z
            .number()
            .int()
            .min(0)
            .max(COLOR_NAMES.length - 1),
    }),
    // Ends a round without a Host, between two games.
    z.object({ type: z.literal("close") }),
    // Begins a round without a Host.
    z.object({ type: z.literal("start") }),
    // The next game, asked for from a phone so that the Host is not needed.
    z.object({ type: z.literal("again"), game: z.number().int().min(1) }),
]);
export type PlayerAction = z.infer<typeof playerActionSchema>;

export function applyPlayerAction(
    before: WallState,
    token: string,
    action: PlayerAction,
    now: number,
    newId: () => string,
): WallState {
    const state = settle(before, now);
    const you = state.players.find((p) => p.token === token);
    if (state.closed) {
        if (action.type === "join" && !you) throw new WallRuleError("Die Runde ist geschlossen.");
        return state;
    }
    if (action.type === "join") {
        if (you) return state;
        if (state.open) {
            if (state.players.length >= MAX_SEATS) throw new WallRuleError("Die Runde ist voll.");
            if (state.players.some((p) => p.name.toLowerCase() === action.name.toLowerCase()))
                throw new WallRuleError("Den Namen hat schon jemand.");
        }
        return { ...state, players: [...state.players, { id: newId(), token, name: action.name, out: false }] };
    }
    if (!you || you.out) return state;
    if (action.type === "color") {
        const others = colored(state.players, state.game).filter((id) => id !== you.id);
        const picked = state.players.some((p) => others.includes(p.id) && p.color === action.color);
        // Once somebody has placed a piece, the colours stay. A game started from the Lobby begins before the
        // phones are there, so until then they may still bring the colour they remember.
        const running = state.game && state.game.phase !== "over" && (state.game.phase === "moving" || state.game.last);
        if (running || picked) return state;
        return { ...state, players: state.players.map((p) => (p.id === you.id ? { ...p, color: action.color } : p)) };
    }
    if (action.type === "close") {
        if (!state.open || state.players[0]?.id !== you.id || (state.game && state.game.phase !== "over")) return state;
        return { ...state, closed: true };
    }
    if (action.type === "start") {
        if (!state.open || state.game || state.players[0]?.id !== you.id) return state;
        return startGame(state, now);
    }
    if (action.type === "again") {
        if (state.game?.phase !== "over" || state.game.number !== action.game) return state;
        return startGame(state, now);
    }
    const game = running(state, action.turn);
    // A tap that comes twice, or too late, changes nothing.
    if (!game || game.turn.playerId !== you.id) return state;
    if (action.type === "pass") return canMove(game, you.id) ? state : touched(advance(state, game, now));
    if (action.type === "place") return game.phase === "placing" ? touched(place(state, action.cell, now)) : state;
    return game.phase === "moving" ? touched(move(state, action, now)) : state;
}

export const hostActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("skip"), turn }),
    z.object({ type: z.literal("pause"), paused: z.boolean() }),
    z.object({ type: z.literal("finish") }),
    z.object({ type: z.literal("new"), game: z.number().int().min(0) }),
    z.object({ type: z.literal("set-out"), playerId: z.string(), out: z.boolean() }),
    z.object({
        type: z.literal("settings"),
        seconds: z.number().int().min(0).max(600).optional(),
        // Counts from the next game on: nobody loses or gains one in the middle.
        breaks: breaksSchema.optional(),
    }),
]);
export type HostAction = z.infer<typeof hostActionSchema>;

// The Host is not needed to play; these are for a game that is stuck.
export function applyHostAction(before: WallState, action: HostAction, now: number): WallState {
    const state = settle(before, now);
    const game = state.game;
    switch (action.type) {
        case "new":
            return action.game === state.games ? startGame(state, now) : state;
        case "settings": {
            const { seconds = state.settings.seconds, breaks = state.settings.breaks } = action;
            const settings = { seconds, breaks };
            // Only a new time restarts the clock.
            if (!game || game.phase === "over" || seconds === state.settings.seconds) return { ...state, settings };
            const endsAt = clock(settings, now);
            return { ...state, settings, game: { ...game, turn: { ...game.turn, endsAt, pausedLeft: null } } };
        }
        case "set-out": {
            const players = state.players.map((p) => (p.id === action.playerId ? { ...p, out: action.out } : p));
            const next = { ...state, players };
            if (!game || game.phase === "over") return next;
            // Whoever goes leaves their turn behind; the walls stay.
            if (action.out && game.turn.playerId === action.playerId) return advance(next, game, now);
            if (activeSeats(players, game).length < 2 || (game.phase === "moving" && separated(players, game)))
                return advance(next, game, now);
            return next;
        }
        case "skip": {
            if (!running(state, action.turn)) return state;
            // A skipped placement still has to happen, so it is made by chance.
            if (game!.phase === "placing") return onTimeout(state, now, Math.random);
            return advance(state, game!, now);
        }
        case "pause": {
            if (!game || game.phase === "over") return state;
            const { endsAt, pausedLeft } = game.turn;
            if (action.paused === (pausedLeft !== null) || (action.paused && endsAt === null)) return state;
            const turn = action.paused
                ? { ...game.turn, endsAt: null, pausedLeft: Math.max(0, endsAt! - now) }
                : { ...game.turn, endsAt: now + pausedLeft!, pausedLeft: null };
            return { ...state, game: { ...game, turn } };
        }
        case "finish": {
            if (!game || game.phase === "over") return state;
            const turn = { ...game.turn, endsAt: null, pausedLeft: null };
            return { ...state, game: { ...game, phase: "over", aborted: true, turn } };
        }
    }
}

// Everything is open: phones, TV and Host see the same board. Only the seat keys stay on the server.
// The state has to be settled and stored first: a timeout picks by chance.
export function toWallView(revision: number, state: WallState, now: number, token?: string) {
    const you = state.players.find((p) => p.token === token);
    return {
        revision,
        serverNow: now,
        settings: state.settings,
        games: state.games,
        game: state.game,
        players: state.players.map(({ id, name, out, color }) => ({ id, name, out, color })),
        colors: colorsOf(state.players, colored(state.players, state.game)),
        you: you?.id ?? null,
        open: state.open ?? false,
        closed: state.closed ?? false,
    };
}
export type WallView = ReturnType<typeof toWallView>;
