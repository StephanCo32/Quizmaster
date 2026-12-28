import {
    applyPlayerAction,
    destinations,
    neighbour,
    openSides,
    regions,
    scores,
    SIZE,
    walledSides,
    without,
    type Game,
    type PlayerAction,
    type WallState,
} from "./game";

// The computer opponent of a solo round. It plays by the same actions as a phone.
export const LEVELS = ["easy", "medium", "hard"] as const;
export type Level = (typeof LEVELS)[number];
export const LEVEL_NAMES: Record<Level, string> = { easy: "Leicht", medium: "Mittel", hard: "Schwer" };

const CELLS = SIZE * SIZE;

// Every move the player on turn is allowed to make.
export function actions(game: Game): PlayerAction[] {
    const turn = game.turn.number;
    const you = game.turn.playerId;
    if (game.phase === "over") return [];
    if (game.phase === "placing") {
        const taken = new Set(game.pieces.map((p) => p.at));
        return [...Array(CELLS).keys()]
            .filter((cell) => !taken.has(cell))
            .map((cell) => ({ type: "place", turn, cell }));
    }
    const found: PlayerAction[] = [];
    for (const piece of game.pieces.filter((p) => p.owner === you)) {
        const breaks = game.breakers.includes(you) ? walledSides(game.walls, piece.at) : [];
        for (const breakSide of [null, ...breaks]) {
            const walls = breakSide ? without(game.walls, piece.at, breakSide) : game.walls;
            for (const to of destinations(game.pieces, walls, piece))
                for (const side of openSides(walls, to))
                    found.push({ type: "move", turn, pieceId: piece.id, to, side, breakSide });
        }
    }
    return found.length ? found : [{ type: "pass", turn }];
}

// How many turns this player's pieces need to each square.
function reach(game: Game, mine: (owner: string) => boolean): number[] {
    const taken = new Set(game.pieces.map((p) => p.at));
    const steps = Array<number>(CELLS).fill(Infinity);
    const queue = game.pieces.filter((p) => mine(p.owner)).map((p) => p.at);
    for (const cell of queue) steps[cell] = 0;
    for (let i = 0; i < queue.length; i++)
        for (const side of openSides(game.walls, queue[i])) {
            const next = neighbour(queue[i], side)!;
            if (taken.has(next) || steps[next] !== Infinity) continue;
            steps[next] = steps[queue[i]] + 1;
            queue.push(next);
        }
    return steps.map((d) => Math.ceil(d / 2));
}

// How good the board is for one player: squares already walled in, squares reached first, room to move.
function judge(state: WallState, me: string): number {
    const game = state.game!;
    if (game.phase === "over") {
        const all = scores(state.players, game);
        const own = all.find((s) => s.playerId === me)!;
        const others = all.filter((s) => s.playerId !== me);
        const best = Math.max(0, ...others.map((s) => s.total));
        const largest = Math.max(0, ...others.map((s) => s.largest));
        return (own.total - best) * 100 + (own.largest - largest) + (own.total > best ? 1000 : 0);
    }
    const mine = reach(game, (owner) => owner === me);
    const theirs = reach(game, (owner) => owner !== me);
    let value = 0;
    for (let cell = 0; cell < CELLS; cell++) value += Math.sign(theirs[cell] - mine[cell]) || 0;
    for (const region of regions(state.players, game))
        if (region.owners.length === 1) value += region.cells.length * (region.owners[0] === me ? 0.5 : -0.5);
    for (const piece of game.pieces) {
        const room = Math.min(4, destinations(game.pieces, game.walls, piece).length - 1);
        value += piece.owner === me ? room * 0.4 : -room * 0.4;
    }
    return value;
}

const after = (state: WallState, action: PlayerAction): WallState => {
    const token = state.players.find((p) => p.id === state.game!.turn.playerId)!.token;
    // Without a clock, so the moment does not matter.
    return applyPlayerAction(state, token, action, 0, () => "");
};

type Rated = { action: PlayerAction; state: WallState; value: number };

export function computerAction(state: WallState, level: Level, random: () => number = Math.random): PlayerAction {
    const game = state.game!;
    const me = game.turn.playerId;
    const all = actions(game);
    const pick = () => all[Math.floor(random() * all.length)];
    // The easy one mostly does whatever comes to mind.
    if (level === "easy" && random() < 0.75) return pick();
    const noise = level === "hard" ? 0.01 : level === "medium" ? 3 : 6;
    const rated: Rated[] = all.map((action) => {
        const next = after(state, action);
        return { action, state: next, value: judge(next, me) + random() * noise };
    });
    rated.sort((a, b) => b.value - a.value);
    if (level !== "hard") return rated[0].action;
    // The hard one also looks at the best answer to each of its most promising moves.
    let best = rated[0];
    let bestValue = -Infinity;
    for (const candidate of rated.slice(0, 16)) {
        const reply = candidate.state.game!;
        let worst = candidate.value;
        if (reply.phase !== "over" && reply.turn.playerId !== me) {
            worst = Infinity;
            for (const answer of actions(reply)) {
                worst = Math.min(worst, judge(after(candidate.state, answer), me));
                if (worst <= bestValue) break;
            }
        }
        if (worst > bestValue) {
            best = candidate;
            bestValue = worst;
        }
    }
    return best.action;
}
