import { describe, expect, it } from "vitest";
import {
    applyHostAction,
    applyPlayerAction,
    canMove,
    createWallState,
    destinations,
    edgeKey,
    gains,
    openSides,
    scores,
    settle,
    startGame,
    toWallView,
    winners,
    type Game,
    type WallState,
    playerActionSchema,
} from "./game";

const NAMES = ["Anna", "Ben", "Carla", "David", "Emre"];
let ids = 0;
const newId = () => `p${++ids}`;

function lobby(count: number, seconds = 90): WallState {
    ids = 0;
    return NAMES.slice(0, count).reduce(
        (state, name) => applyPlayerAction(state, `t-${name}`, { type: "join", name }, 0, newId),
        createWallState({ seconds }),
    );
}
const tokenOf = (state: WallState, id: string) => state.players.find((p) => p.id === id)!.token;
const act = (state: WallState, action: Parameters<typeof applyPlayerAction>[2], now = 1000) =>
    applyPlayerAction(state, tokenOf(state, state.game!.turn.playerId), action, now, newId);

// Everybody places on the first free square of the given ones.
function placed(count: number, cells: number[]): WallState {
    let state = startGame(lobby(count), 0);
    for (const cell of cells) state = act(state, { type: "place", turn: state.game!.turn.number, cell });
    return state;
}

// A column of walls east of `col`, for every row in `rows`.
const wallsEastOf = (col: number, rows: number[]) =>
    Object.fromEntries(rows.map((row) => [edgeKey(row * 7 + col, row * 7 + col + 1), "p1"]));

describe("setting up", () => {
    it("needs two players and seats at most four", () => {
        expect(() => startGame(lobby(1), 0)).toThrow("mindestens 2");
        const game = startGame(lobby(5), 0).game!;
        expect(game.seats).toEqual(["p1", "p2", "p3", "p4"]);
        expect(game.breakers).toHaveLength(4);
    });

    it("places in snake order", () => {
        let state = startGame(lobby(3), 0);
        const order = [];
        for (const cell of [0, 1, 2, 3, 4, 5]) {
            order.push(state.game!.turn.playerId);
            state = act(state, { type: "place", turn: state.game!.turn.number, cell });
        }
        expect(order).toEqual(["p1", "p2", "p3", "p3", "p2", "p1"]);
        expect(state.game!.phase).toBe("moving");
        expect(state.game!.turn.playerId).toBe("p1");
    });

    it("with two, sets two pieces each and lets them place two more without wall breaking", () => {
        const state = placed(2, [0, 1, 2, 3]);
        expect(state.game!.pieces).toHaveLength(8);
        expect(state.game!.breakers).toEqual([]);
        expect(state.game!.phase).toBe("moving");
    });

    it("refuses an occupied square, and ignores a tap out of turn or sent twice", () => {
        const start = startGame(lobby(3), 0);
        const once = act(start, { type: "place", turn: 1, cell: 10 });
        expect(() => act(once, { type: "place", turn: 2, cell: 10 })).toThrow("schon eine Figur");
        expect(act(once, { type: "place", turn: 1, cell: 11 })).toBe(once);
        expect(applyPlayerAction(once, "t-Anna", { type: "place", turn: 2, cell: 11 }, 1000, newId)).toBe(once);
    });

    it("lets those who watched play the next game", () => {
        let state = startGame(lobby(5), 0);
        state = applyHostAction(state, { type: "finish" }, 0);
        state = applyPlayerAction(state, "t-Anna", { type: "again", game: 1 }, 0, newId);
        expect(state.game!.seats).toContain("p5");
        expect(state.game!.seats).toHaveLength(4);
        expect(applyPlayerAction(state, "t-Anna", { type: "again", game: 1 }, 0, newId)).toBe(state);
    });
});

describe("moving and building", () => {
    const state = () => placed(3, [0, 6, 48, 42, 24, 3]);

    it("goes up to two steps, around corners, never through pieces or walls", () => {
        const game: Game = { ...state().game!, walls: { [edgeKey(0, 7)]: "p1" } };
        const reach = destinations(
            game.pieces,
            game.walls,
            game.pieces.find((p) => p.at === 0)!,
        );
        expect(reach.sort((a, b) => a - b)).toEqual([0, 1, 2, 8]);
    });

    it("builds one wall beside the piece and hands over", () => {
        const start = state();
        const piece = start.game!.pieces.find((p) => p.owner === "p1" && p.at === 0)!;
        const next = act(start, { type: "move", turn: start.game!.turn.number, pieceId: piece.id, to: 8, side: "e" });
        expect(next.game!.walls).toEqual({ [edgeKey(8, 9)]: "p1" });
        expect(next.game!.turn.playerId).toBe("p2");
        expect(openSides(next.game!.walls, 8)).toEqual(["n", "s", "w"]);
    });

    it("refuses the rim, a square too far and somebody else's piece", () => {
        const start = state();
        const [mine, theirs] = ["p1", "p2"].map((id) => start.game!.pieces.find((p) => p.owner === id)!);
        const move = { type: "move", turn: start.game!.turn.number, pieceId: mine.id, to: mine.at } as const;
        expect(() => act(start, { ...move, to: 0, side: "n", pieceId: theirs.id })).toThrow("nicht deine");
        expect(() => act(start, { ...move, to: 30, side: "s" })).toThrow();
    });

    it("tears down one wall once, and then moves through", () => {
        const start = state();
        const walled = { ...start, game: { ...start.game!, walls: { [edgeKey(0, 1)]: "p2" } } };
        const piece = walled.game.pieces.find((p) => p.owner === "p1" && p.at === 0)!;
        const move = { type: "move", turn: walled.game.turn.number, pieceId: piece.id, to: 2, side: "s" } as const;
        const next = act(walled, { ...move, breakSide: "e" });
        expect(next.game!.walls[edgeKey(0, 1)]).toBeUndefined();
        expect(next.game!.breakers).toEqual(["p2", "p3"]);
    });
});

describe("tearing walls down", () => {
    const breakers = (breaks: "auto" | 0 | 2, count: number) =>
        startGame({ ...lobby(count), settings: { seconds: 90, breaks } }, 0).game!.breakers;

    it("is as often as the Host has set it", () => {
        expect(breakers("auto", 2)).toEqual([]);
        expect(breakers(0, 4)).toEqual([]);
        expect(breakers(2, 2)).toEqual(["p1", "p1", "p2", "p2"]);
    });

    it("counts down one at a time, and a change waits for the next game", () => {
        let state = startGame({ ...lobby(3), settings: { seconds: 90, breaks: 2 } }, 0);
        for (const cell of [0, 6, 48, 42, 24, 3])
            state = act(state, { type: "place", turn: state.game!.turn.number, cell });
        state = { ...state, game: { ...state.game!, walls: { [edgeKey(0, 1)]: "p2" } } };
        const off = applyHostAction(state, { type: "settings", breaks: 0 }, 1000);
        expect(off.game).toBe(state.game);
        const move = { type: "move", turn: off.game!.turn.number, pieceId: "p1:0", to: 2, side: "s" } as const;
        const after = act(off, { ...move, breakSide: "e" }).game!;
        // Shown on the board afterwards: where from, where to, the new wall and the one that went.
        expect(after.last).toMatchObject({ from: 0, to: 2, wall: edgeKey(2, 9), broke: edgeKey(0, 1) });
        expect(after.breakers).toEqual(["p1", "p2", "p2", "p3", "p3"]);
    });
});

describe("what a planned wall would give", () => {
    // Walls run down east of column 0, all but the last one. One piece of Anna's stands in the column.
    const almost = () => {
        const state = placed(2, [14, 48, 41, 1]);
        const at = [
            { id: "a", owner: "p1", at: 14 },
            { id: "b", owner: "p1", at: 1 },
            { id: "c", owner: "p2", at: 48 },
        ];
        const game = { ...state.game!, pieces: at, walls: wallsEastOf(0, [0, 1, 2, 3, 4, 5]) };
        return { players: state.players, game };
    };

    it("names the squares of the territory the wall completes", () => {
        const { players, game } = almost();
        expect(gains(players, game, { pieceId: "a", to: 42, side: "e", breakSide: null })).toEqual([
            { owner: "p1", cells: [0, 7, 14, 21, 28, 35, 42] },
        ]);
    });

    it("gives nothing for a wall that closes nothing, or for squares already held", () => {
        const { players, game } = almost();
        expect(gains(players, game, { pieceId: "a", to: 14, side: "n", breakSide: null })).toEqual([]);
        const closed = { ...game, walls: wallsEastOf(0, [0, 1, 2, 3, 4, 5, 6]) };
        expect(gains(players, closed, { pieceId: "a", to: 14, side: "s", breakSide: null })).toEqual([]);
    });
});

describe("the end", () => {
    // Anna left of a wall through the whole board, Ben right of it; the last piece of wall is missing.
    function almost(): WallState {
        const start = placed(2, [1, 4, 15, 18]);
        const pieces = [
            { id: "p1:0", owner: "p1", at: 44 },
            { id: "p2:0", owner: "p2", at: 47 },
        ];
        return {
            ...start,
            game: { ...start.game!, pieces, walls: wallsEastOf(2, [0, 1, 2, 3, 4, 5]) },
        };
    }

    it("comes when nobody shares a territory, and the bigger one wins", () => {
        const start = almost();
        const next = act(start, { type: "move", turn: start.game!.turn.number, pieceId: "p1:0", to: 44, side: "e" });
        expect(next.game!.phase).toBe("over");
        expect(scores(next.players, next.game!)).toEqual([
            { playerId: "p1", total: 21, largest: 21 },
            { playerId: "p2", total: 28, largest: 28 },
        ]);
        expect(winners(next.players, next.game!)).toEqual(["p2"]);
        expect(next.game!.turn.endsAt).toBeNull();
    });

    it("breaks a level total by the biggest single territory, else both win", () => {
        const start = almost();
        const game: Game = { ...start.game!, phase: "over", walls: {}, pieces: start.game!.pieces.slice(0, 1) };
        expect(winners(start.players, game)).toEqual(["p1"]);
        expect(winners(start.players, { ...game, pieces: [] })).toEqual(["p1", "p2"]);
    });

    it("comes when only one is left", () => {
        const start = almost();
        const next = applyHostAction(start, { type: "set-out", playerId: "p2", out: true }, 1000);
        expect(next.game!.phase).toBe("over");
        expect(winners(next.players, next.game!)).toEqual(["p1"]);
    });
});

describe("the clock", () => {
    it("places by chance when it runs out, and calls the game off when nobody does anything", () => {
        let state = startGame(lobby(3), 0);
        state = settle(state, 90_000, () => 0);
        expect(state.game!.pieces.map((p) => p.at)).toEqual([0]);
        expect(state.game!.turn.playerId).toBe("p2");
        state = settle(state, 200_000, () => 0);
        state = settle(state, 300_000, () => 0);
        expect(state.game!.phase).toBe("over");
        expect(state.game!.aborted).toBe(true);
        expect(winners(state.players, state.game!)).toEqual([]);
    });

    it("builds a wall without moving once the pieces stand", () => {
        const start = placed(3, [0, 6, 48, 42, 24, 3]);
        const next = settle(start, start.game!.turn.endsAt!, () => 0);
        expect(Object.keys(next.game!.walls)).toHaveLength(1);
        expect(next.game!.turn.playerId).toBe("p2");
        expect(canMove(next.game!, "p2")).toBe(true);
    });

    it("can be paused, and counts from a player's tap again", () => {
        const start = startGame(lobby(3), 0);
        const paused = applyHostAction(start, { type: "pause", paused: true }, 30_000);
        expect(settle(paused, 999_999)).toBe(paused);
        const on = applyHostAction(paused, { type: "pause", paused: false }, 100_000);
        expect(on.game!.turn.endsAt).toBe(160_000);
        const late = settle(on, 160_000, () => 0);
        expect(act(late, { type: "place", turn: 2, cell: 20 }, 161_000).game!.idle).toBe(0);
    });
});

it("never shows the seat keys", () => {
    const view = toWallView(1, startGame(lobby(2), 0), 0, "t-Ben");
    expect(view.you).toBe("p2");
    expect(JSON.stringify(view)).not.toContain("t-Anna");
});

describe("a round without a Host", () => {
    const join = (state: WallState, name: string) =>
        applyPlayerAction(state, `t-${name}`, { type: "join", name }, 0, newId);
    const start = (state: WallState, name: string) =>
        applyPlayerAction(state, `t-${name}`, { type: "start" }, 0, newId);
    const open = () => {
        ids = 0;
        return join({ ...createWallState(), open: true }, "Anna");
    };

    it("is started by whoever opened it, once two are there", () => {
        expect(() => start(open(), "Anna")).toThrow("mindestens 2");
        const two = join(open(), "Ben");
        expect(start(two, "Ben").game).toBeNull();
        const started = start(two, "Anna");
        expect(started.game!.seats).toEqual(["p1", "p2"]);
        // A second tap changes nothing.
        expect(start(started, "Anna")).toBe(started);
    });

    it("takes four people, each with a name of their own", () => {
        expect(
            () => join(open(), "Ben") && applyPlayerAction(open(), "t-x", { type: "join", name: "anna" }, 0, newId),
        ).toThrow("schon jemand");
        const full = ["Ben", "Carla", "David"].reduce(join, open());
        expect(() => join(full, "Emre")).toThrow("voll");
    });

    it("is closed by whoever opened it, but not in the middle of a game", () => {
        const close = (state: WallState, name: string) =>
            applyPlayerAction(state, `t-${name}`, { type: "close" }, 0, newId);
        const two = join(open(), "Ben");
        expect(close(two, "Ben").closed).toBeUndefined();
        const running = start(two, "Anna");
        expect(close(running, "Anna")).toBe(running);
        const closed = close(two, "Anna");
        expect(closed.closed).toBe(true);
        expect(() => join(closed, "Carla")).toThrow("geschlossen");
        expect(start(closed, "Anna")).toBe(closed);
    });

    it("cannot be started from the phones when a Host runs it", () => {
        const state = lobby(2);
        expect(applyPlayerAction(state, "t-Anna", { type: "start" }, 0, newId)).toBe(state);
    });
});

describe("Wall Go colours", () => {
    const join = (state: WallState, token: string) =>
        applyPlayerAction(state, token, { type: "join", name: token }, 0, () => token);
    const pick = (state: WallState, token: string, color: number) =>
        applyPlayerAction(state, token, { type: "color", color }, 0, () => token);
    const colors = (state: WallState) => toWallView(0, state, 0).colors;
    const two = () => join(join(createWallState({ seconds: 0 }), "a"), "b");

    it("follows the seats until somebody picks", () => {
        expect(colors(two())).toEqual({ a: 0, b: 1 });
    });

    it("gives a picked colour to whoever picked it first, and moves the other one on", () => {
        const picked = pick(two(), "b", 0);
        expect(colors(picked)).toEqual({ a: 1, b: 0 });
        expect(colors(pick(picked, "a", 0))).toEqual({ a: 1, b: 0 });
        expect(colors(pick(picked, "a", 3))).toEqual({ a: 3, b: 0 });
    });

    it("offers eight colours", () => {
        expect(colors(pick(two(), "a", 7))).toEqual({ a: 7, b: 0 });
        expect(() => playerActionSchema.parse({ type: "color", color: 8 })).toThrow();
    });

    it("keeps the colours once a piece has been placed, until the game is over", () => {
        const started = applyHostAction(two(), { type: "new", game: 0 }, 0);
        expect(colors(pick(started, "a", 2))).toEqual({ a: 2, b: expect.any(Number) });
        const placed = applyPlayerAction(
            started,
            // The join helper uses the name as the id.
            started.game!.turn.playerId,
            { type: "place", turn: 1, cell: 0 },
            0,
            () => "x",
        );
        expect(placed.game!.last).not.toBeNull();
        expect(colors(pick(placed, "a", 2))).toEqual(colors(placed));
        const over = { ...placed, game: { ...placed.game!, phase: "over" as const } };
        expect(colors(pick(over, "a", 2)).a).toBe(2);
    });
});
