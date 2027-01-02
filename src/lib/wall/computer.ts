import { Board, moveList } from "./engine";
import type { PlayerAction, WallState } from "./game";

// The computer opponent of a solo round. It plays by the same actions as a phone.
export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
// These look further ahead than the others.
export const MASTER_LEVELS = [11, 12, 13, 14] as const;
export type Level = (typeof LEVELS)[number] | (typeof MASTER_LEVELS)[number];

// `mistake`: how badly a move is judged, roughly the size of a usual mistake in squares; a mistake is the rarer,
// the bigger it is. `positions`: how many positions a master level may look at for one move; the others all look
// equally far. Measured so that each level wins about three of four games against the one below
// (docs/spiele/wall-go.md).
const SKILL: Record<Level, { mistake: number; positions?: number }> = {
    1: { mistake: 150 },
    2: { mistake: 32 },
    3: { mistake: 10.7 },
    4: { mistake: 5.3 },
    5: { mistake: 3.4 },
    6: { mistake: 2.35 },
    7: { mistake: 1.78 },
    8: { mistake: 1.38 },
    9: { mistake: 1.04 },
    10: { mistake: 0.74 },
    11: { mistake: 0.58, positions: 10_000 },
    12: { mistake: 0.21, positions: 10_000 },
    13: { mistake: 0.05, positions: 40_000 },
    14: { mistake: 0.05, positions: 200_000 },
};
// How many of its own moves are followed, and how many of the moves after that: the most promising ones.
const OWN_MOVES = 24;
const ANSWERS = 12;
// Looking further pays more than looking at more moves.
const MASTER_ANSWERS = 8;
const MOST_MOVES_AHEAD = 12;
// A finished game counts like this many squares, so that the weaker levels can overlook the end as well.
const FINISHED = 60;

type Rated = { move: number; mistake: number; value: number };
const lists = Array.from({ length: MOST_MOVES_AHEAD + 1 }, moveList);

// One search at a time: how many positions it may still look at, and how many answers it follows.
let left = Infinity;
let answers = ANSWERS;

function valueOf(board: Board, me: number) {
    left--;
    const value = board.judge(me);
    return board.over ? (value > 0 ? FINISHED : -FINISHED) + value / 100 : value;
}

// What a position is worth after the next moves. `floor` and `ceiling` are what both sides have for
// certain elsewhere; outside of them the exact value does not matter. Means nothing once `left` is used up.
function ahead(board: Board, me: number, moves: number, floor: number, ceiling: number): number {
    if (board.over) return valueOf(board, me);
    const mine = board.turn === me;
    const list = lists[moves];
    const count = board.moves(list);
    const look = () => valueOf(board, me);
    let following: { move: number; value: number }[] | null = null;
    if (moves > 1) {
        following = [];
        for (let i = 0; i < count; i++) following.push({ move: list[i], value: board.with(list[i], look) });
        following.sort((a, b) => (mine ? b.value - a.value : a.value - b.value));
    }
    let best = mine ? -Infinity : Infinity;
    for (let i = 0; i < (following ? Math.min(count, answers) : count) && left > 0; i++) {
        const value = following
            ? board.with(following[i].move, () => ahead(board, me, moves - 1, floor, ceiling))
            : board.with(list[i], look);
        best = mine ? Math.max(best, value) : Math.min(best, value);
        if (mine) floor = Math.max(floor, best);
        else ceiling = Math.min(ceiling, best);
        if (floor >= ceiling) break;
    }
    return best;
}

// The best of these moves when looking so many moves further; null if there was no time for a single one.
function bestOf(board: Board, me: number, rated: Rated[], moves: number): { at: number; value: number } | null {
    let best: { at: number; value: number } | null = null;
    for (const [at, { move, mistake }] of rated.entries()) {
        const floor: number = (best?.value ?? -Infinity) - mistake;
        const value: number = mistake + board.with(move, () => ahead(board, me, moves, floor, Infinity));
        if (left <= 0) break;
        if (!best || value > best.value) best = { at, value };
    }
    return best;
}

export function computerAction(state: WallState, level: Level, random: () => number = Math.random): PlayerAction {
    const skill = SKILL[level];
    const board = new Board(state.game!, state.players);
    const me = board.turn;
    const count = board.moves(lists[0]);
    left = Infinity;
    answers = skill.positions ? MASTER_ANSWERS : ANSWERS;
    let rated: Rated[] = [];
    for (let i = 0; i < count; i++) {
        const move = lists[0][i];
        // Gumbel noise: the chance of a move falls evenly with how much worse it is than the best one.
        const mistake = -skill.mistake * Math.log(-Math.log(random() * 0.999998 + 0.000001));
        rated.push({ move, mistake, value: mistake + board.with(move, () => valueOf(board, me)) });
    }
    rated = rated.sort((a, b) => b.value - a.value).slice(0, OWN_MOVES);
    if (!skill.positions) return board.action(rated[bestOf(board, me, rated, 2)!.at].move);
    // One move further each time, the best one first, until all positions are used up or the game is won.
    left = skill.positions;
    for (let moves = 1; moves <= MOST_MOVES_AHEAD; moves++) {
        const best = bestOf(board, me, rated, moves);
        if (!best) break;
        rated.unshift(...rated.splice(best.at, 1));
        if (left <= 0 || best.value - rated[0].mistake >= FINISHED) break;
    }
    return board.action(rated[0].move);
}
