import { describe, expect, it } from "vitest";
import { computerAction, LEVELS, MASTER_LEVELS, type Level } from "./computer";
import { applyHostAction, applyPlayerAction, createWallState, winners, type WallState } from "./game";

// The same numbers every run.
function seeded(seed: number) {
    return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

export function match(first: Level, second: Level, seed: number, count = 2) {
    const random = seeded(seed);
    const levels = [first, second, second, second].slice(0, count);
    let state: WallState = createWallState({ seconds: 0 });
    levels.forEach((_, i) => {
        state = applyPlayerAction(state, `t${i}`, { type: "join", name: `P${i}` }, 0, () => `p${i}`);
    });
    // Seats rotate from game to game, so both sides begin equally often.
    state = applyHostAction({ ...state, games: seed % 2 }, { type: "new", game: seed % 2 }, 0);
    for (let turns = 0; state.game!.phase !== "over"; turns++) {
        if (turns > 300) throw new Error("The game never ends.");
        const i = Number(state.game!.turn.playerId.slice(1));
        const before = state;
        state = applyPlayerAction(state, `t${i}`, computerAction(state, levels[i], random), 0, () => "");
        if (state === before) throw new Error("The computer made a move that does nothing.");
    }
    return winners(state.players, state.game!);
}

const points = (first: Level, second: Level, games: number) =>
    Array.from({ length: games }, (_, i) => match(first, second, i + 1)).reduce(
        (sum, won) => sum + (won.includes("p0") ? (won.length > 1 ? 0.5 : 1) : 0),
        0,
    ) / games;

describe("the computer opponent", () => {
    it("plays whole games at every level and with several opponents", () => {
        for (const level of [...LEVELS, ...MASTER_LEVELS]) expect(() => match(level, 1, 7)).not.toThrow();
        expect(() => match(6, 2, 3, 4)).not.toThrow();
    }, 120000);

    // Two levels apart, about nine of ten games are won, so a few games already show that the steps are there.
    it.each(LEVELS.slice(2))(
        "is clearly stronger at level %i than two below",
        (level) => {
            expect(points(level, (level - 2) as Level, 30)).toBeGreaterThanOrEqual(0.7);
        },
        120000,
    );

    it("is clearly stronger at the master levels than at level 10", () => {
        expect(points(12, 10, 20)).toBeGreaterThanOrEqual(0.7);
    }, 120000);
});
