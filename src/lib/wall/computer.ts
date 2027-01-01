import { Board, moveList } from "./engine";
import type { PlayerAction, WallState } from "./game";

// The computer opponent of a solo round. It plays by the same actions as a phone.
export const LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
export type Level = (typeof LEVELS)[number];

// Every level looks equally far ahead; they differ only in how badly a move is judged. The number is roughly
// the size of a usual mistake, in squares; a mistake is the rarer, the bigger it is. Measured so that each
// level wins about three of four games against the one below (docs/spiele/wall-go.md).
const MISTAKE: Record<Level, number> = {
    1: 150,
    2: 32,
    3: 10.7,
    4: 5.3,
    5: 3.4,
    6: 2.35,
    7: 1.78,
    8: 1.38,
    9: 1.04,
    10: 0.74,
};
// How many of its own moves and of the answers to them are followed: the most promising ones.
const OWN_MOVES = 24;
const ANSWERS = 12;
// A finished game counts like this many squares, so that the weaker levels can overlook the end as well.
const FINISHED = 60;

type Rated = { move: number; mistake: number; value: number };
const lists = [moveList(), moveList(), moveList()];

function valueOf(board: Board, me: number) {
    const value = board.judge(me);
    return board.over ? (value > 0 ? FINISHED : -FINISHED) + value / 100 : value;
}

// What a position is worth after the next two moves. `floor` and `ceiling` are what both sides have for
// certain elsewhere; outside of them the exact value does not matter.
function ahead(board: Board, me: number, moves: 1 | 2, floor: number, ceiling: number): number {
    if (board.over) return valueOf(board, me);
    const mine = board.turn === me;
    const list = lists[moves];
    const count = board.moves(list);
    const look = () => valueOf(board, me);
    let following: { move: number; value: number }[] | null = null;
    if (moves === 2) {
        following = [];
        for (let i = 0; i < count; i++) following.push({ move: list[i], value: board.with(list[i], look) });
        following.sort((a, b) => (mine ? b.value - a.value : a.value - b.value));
    }
    let best = mine ? -Infinity : Infinity;
    for (let i = 0; i < (following ? Math.min(count, ANSWERS) : count); i++) {
        const value = following
            ? board.with(following[i].move, () => ahead(board, me, 1, floor, ceiling))
            : board.with(list[i], look);
        best = mine ? Math.max(best, value) : Math.min(best, value);
        if (mine) floor = Math.max(floor, best);
        else ceiling = Math.min(ceiling, best);
        if (floor >= ceiling) break;
    }
    return best;
}

export function computerAction(state: WallState, level: Level, random: () => number = Math.random): PlayerAction {
    const board = new Board(state.game!, state.players);
    const me = board.turn;
    const list = lists[0];
    const count = board.moves(list);
    const rated: Rated[] = [];
    for (let i = 0; i < count; i++) {
        // Gumbel noise: the chance of a move falls evenly with how much worse it is than the best one.
        const mistake = -MISTAKE[level] * Math.log(-Math.log(random() * 0.999998 + 0.000001));
        rated.push({ move: list[i], mistake, value: mistake + board.with(list[i], () => valueOf(board, me)) });
    }
    rated.sort((a, b) => b.value - a.value);
    let best = rated[0].move;
    let bestValue = -Infinity;
    for (const { move, mistake } of rated.slice(0, OWN_MOVES)) {
        const value = mistake + board.with(move, () => ahead(board, me, 2, bestValue - mistake, Infinity));
        if (value > bestValue) {
            best = move;
            bestValue = value;
        }
    }
    return board.action(best);
}
