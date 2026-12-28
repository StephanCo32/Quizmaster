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
// From 1 to 10: less and less left to chance, then looking further.
export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type Level = (typeof LEVELS)[number];

// `random`: how often any move will do. `noise`: how badly the others are judged.
// `answers`: for how many of the best moves the reply is weighed as well.
// `deep`: how often it also thinks about its own move after that reply.
const SKILL: Record<Level, { random: number; noise: number; answers: number; deep: number }> = {
    1: { random: 0.95, noise: 8, answers: 0, deep: 0 },
    2: { random: 0.8, noise: 7, answers: 0, deep: 0 },
    3: { random: 0.65, noise: 6, answers: 0, deep: 0 },
    4: { random: 0.5, noise: 5, answers: 0, deep: 0 },
    5: { random: 0.35, noise: 4, answers: 0, deep: 0 },
    6: { random: 0.2, noise: 3, answers: 0, deep: 0 },
    7: { random: 0.05, noise: 2, answers: 0, deep: 0 },
    8: { random: 0, noise: 0.01, answers: 24, deep: 0 },
    9: { random: 0, noise: 0.01, answers: 24, deep: 0.5 },
    10: { random: 0, noise: 0.01, answers: 24, deep: 1 },
};
// Looking one move further costs much more, so fewer moves are followed.
const DEEP_MOVES = 10;
const DEEP_ANSWERS = 5;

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

// What a position is worth after the answer to it; `floor` is what another move already reaches.
function answered(candidate: Rated, me: string, floor: number, deep: boolean): number {
    const reply = candidate.state.game!;
    if (reply.phase === "over" || reply.turn.playerId === me) return candidate.value;
    let answers = actions(reply).map((action) => {
        const state = after(candidate.state, action);
        return { state, value: judge(state, me) };
    });
    if (deep) answers = answers.sort((a, b) => a.value - b.value).slice(0, DEEP_ANSWERS);
    let worst = Infinity;
    for (const answer of answers) {
        const game = answer.state.game!;
        let value = answer.value;
        if (deep && game.phase !== "over" && game.turn.playerId === me) {
            value = -Infinity;
            for (const action of actions(game)) {
                value = Math.max(value, judge(after(answer.state, action), me));
                // Good enough to know that this answer is not the dangerous one.
                if (value >= worst) break;
            }
        }
        worst = Math.min(worst, value);
        if (worst <= floor) break;
    }
    return worst;
}

export function computerAction(state: WallState, level: Level, random: () => number = Math.random): PlayerAction {
    const game = state.game!;
    const me = game.turn.playerId;
    const all = actions(game);
    const pick = () => all[Math.floor(random() * all.length)];
    const skill = SKILL[level];
    if (random() < skill.random) return pick();
    const rated: Rated[] = all.map((action) => {
        const next = after(state, action);
        return { action, state: next, value: judge(next, me) + random() * skill.noise };
    });
    rated.sort((a, b) => b.value - a.value);
    if (!skill.answers) return rated[0].action;
    // The strong ones also look at the best answer to each of their most promising moves.
    const deep = random() < skill.deep;
    let best = rated[0];
    let bestValue = -Infinity;
    for (const candidate of rated.slice(0, deep ? DEEP_MOVES : skill.answers)) {
        const value = answered(candidate, me, bestValue, deep);
        if (value > bestValue) {
            best = candidate;
            bestValue = value;
        }
    }
    return best.action;
}
