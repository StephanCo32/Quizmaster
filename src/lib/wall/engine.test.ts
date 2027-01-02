import { expect, it } from "vitest";
import { Board, moveList } from "./engine";
import {
    applyHostAction,
    applyPlayerAction,
    createWallState,
    destinations,
    openSides,
    scores,
    walledSides,
    without,
    type Game,
    type PlayerAction,
    type WallState,
} from "./game";

// Every move the player on turn is allowed to make, by the rules in `game.ts`.
function allowed(game: Game): PlayerAction[] {
    const turn = game.turn.number;
    const you = game.turn.playerId;
    if (game.phase === "placing")
        return [...Array(49).keys()]
            .filter((cell) => !game.pieces.some((p) => p.at === cell))
            .map((cell) => ({ type: "place", turn, cell }));
    const found: PlayerAction[] = [];
    for (const piece of game.pieces.filter((p) => p.owner === you))
        for (const breakSide of [null, ...(game.breakers.includes(you) ? walledSides(game.walls, piece.at) : [])]) {
            const walls = breakSide ? without(game.walls, piece.at, breakSide) : game.walls;
            for (const to of destinations(game.pieces, walls, piece))
                for (const side of openSides(walls, to))
                    found.push({ type: "move", turn, pieceId: piece.id, to, side, breakSide });
        }
    return found.length ? found : [{ type: "pass", turn }];
}

const word = (action: PlayerAction) => JSON.stringify(Object.entries(action).sort());

it("knows the same rules as the game, for two to four players and with walls torn down", () => {
    let seed = 5;
    const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    for (let round = 0; round < 24; round++) {
        let state: WallState = createWallState({ seconds: 0, breaks: (round % 4) as 0 | 1 | 2 | 3 });
        for (let i = 0; i < 2 + (round % 3); i++)
            state = applyPlayerAction(state, `t${i}`, { type: "join", name: `P${i}` }, 0, () => `p${i}`);
        state = applyHostAction(state, { type: "new", game: 0 }, 0);
        while (state.game!.phase !== "over") {
            const before = state.game!;
            const board = new Board(before, state.players);
            const list = moveList();
            const moves = [...list.slice(0, board.moves(list))];
            const actions = allowed(before);
            expect(moves.map((move) => word(board.action(move))).sort()).toEqual(actions.map(word).sort());

            const action = actions[Math.floor(random() * actions.length)];
            const move = moves.find((m) => word(board.action(m)) === word(action))!;
            const judged = board.judge(0);
            state = applyPlayerAction(state, `t${before.turn.playerId.slice(1)}`, action, 0, () => "");
            const after = state.game!;
            board.with(move, () => {
                expect(board.over).toBe(after.phase === "over");
                if (!board.over) return expect(after.seats[board.turn]).toBe(after.turn.playerId);
                const totals = scores(state.players, after).map((s) => s.total);
                totals.forEach((own, seat) => {
                    const ahead = own > Math.max(...totals.filter((_, other) => other !== seat));
                    expect(board.judge(seat) >= 1000).toBe(ahead);
                });
            });
            // The move has been taken back completely.
            expect(board.judge(0)).toBe(judged);
            expect(board.moves(list)).toBe(moves.length);
        }
    }
}, 60000);
