import { describe, expect, it } from "vitest";
import {
    applyHostAction,
    applyPlayerAction,
    createRangeleiState,
    fits,
    settle,
    toPlayerView,
    toRangeleiScreen,
    winners,
    type List,
    type RangeleiState,
} from "./game";

// e1 is the biggest (100), e12 the smallest (89).
const list: List = {
    id: "l",
    title: "Zahlen",
    top: "mehr",
    bottom: "weniger",
    unit: "m",
    source: "ausgedacht",
    entries: Array.from({ length: 12 }, (_, i) => ({ id: `e${i + 1}`, name: `Eintrag ${i + 1}`, value: 100 - i })),
};
// Keeps the order of the list: e1 lies, e2 to e9 are offered.
const same = () => 0.999999;

function game(names = ["Anna", "Ben"], settings = {}) {
    let state = createRangeleiState(settings);
    names.forEach((name, i) => {
        state = applyPlayerAction(state, name, { type: "join", name }, 0, () => `p${i}`);
    });
    return applyHostAction(state, { type: "start", number: 1, listId: "l" }, 1000, list, same);
}
const turnOf = (state: RangeleiState) => state.round!.turn.number;
const place = (state: RangeleiState, entryId: string, slot: number) => {
    const locked = applyHostAction(state, { type: "lock", turn: turnOf(state), entryId, slot }, 2000);
    return applyHostAction(locked, { type: "resolve", turn: turnOf(state) }, 2000);
};
const next = (state: RangeleiState) => applyHostAction(state, { type: "next", turn: turnOf(state) }, 3000);

describe("fits", () => {
    it("accepts equal values on either side", () => {
        const twins: List = {
            ...list,
            entries: [
                { id: "a", name: "A", value: 5 },
                { id: "b", name: "B", value: 5 },
            ],
        };
        expect(fits(twins, ["a"], "b", 0)).toBe(true);
        expect(fits(twins, ["a"], "b", 1)).toBe(true);
    });
});

describe("a turn", () => {
    it("starts with one entry lying and eight offered, the rest in reserve", () => {
        const state = game();
        expect(state.round!.ranking).toEqual(["e1"]);
        expect(state.round!.offered).toHaveLength(8);
        expect(state.round!.reserve).toEqual(["e10", "e11", "e12"]);
    });

    it("keeps a right entry and fills its place from the reserve", () => {
        const state = place(game(), "e3", 1);
        expect(state.round!.ranking).toEqual(["e1", "e3"]);
        expect(state.round!.offered[1]).toBe("e10");
        expect(state.players.map((p) => p.lives)).toEqual([3, 3]);
    });

    it("returns a wrong entry to the selection and takes a life", () => {
        const state = place(game(), "e3", 0);
        expect(state.round!.ranking).toEqual(["e1"]);
        expect(state.round!.offered).toContain("e3");
        expect(state.players[0].lives).toBe(2);
    });

    it("passes on to the next Player with lives", () => {
        let state = next(place(game(["Anna", "Ben", "Carla"]), "e2", 1));
        expect(state.round!.turn.playerId).toBe("p1");
        state = applyHostAction(state, { type: "lives", playerId: "p2", lives: 0 }, 3000);
        state = next(place(state, "e3", 2));
        expect(state.round!.turn.playerId).toBe("p0");
    });

    it("lets only the Player whose turn it is tap and lock", () => {
        const state = game();
        const action = { type: "lock", turn: 1, entryId: "e2", slot: 1 } as const;
        expect(applyPlayerAction(state, "Ben", action, 2000, () => "x")).toBe(state);
        expect(applyPlayerAction(state, "Anna", action, 2000, () => "x").round!.turn.locked).toBe(true);
    });

    it("counts a double tap once", () => {
        const state = place(game(), "e3", 0);
        expect(applyHostAction(state, { type: "resolve", turn: 1 }, 2000)).toBe(state);
    });

    it("can be taken back", () => {
        const before = game();
        const state = applyHostAction(place(before, "e3", 0), { type: "undo", turn: 1 }, 4000);
        expect(state.players[0].lives).toBe(3);
        expect(state.round!.result).toBeNull();
        expect(state.round!.offered).toEqual(before.round!.offered);
    });
});

describe("time", () => {
    it("takes a life when nothing was tapped", () => {
        const state = settle(game(), 61_001);
        expect(state.round!.result).toMatchObject({ timeout: true, right: false });
        expect(state.players[0].lives).toBe(2);
    });

    it("locks what was tapped", () => {
        const tapped = applyPlayerAction(
            game(),
            "Anna",
            { type: "choose", turn: 1, entryId: "e2", slot: 1 },
            2000,
            () => "x",
        );
        const state = settle(tapped, 61_001);
        expect(state.round!.turn.locked).toBe(true);
        expect(state.players[0].lives).toBe(3);
    });

    it("can be lengthened while it runs, and switched off", () => {
        const state = game();
        const settings = { ...state.settings, seconds: 75 };
        const longer = applyHostAction(state, { type: "settings", settings }, 2000);
        expect(longer.round!.turn.endsAt).toBe(76_000);
        const off = applyHostAction(longer, { type: "settings", settings: { ...settings, seconds: 0 } }, 2000);
        expect(off.round!.turn.endsAt).toBeNull();
    });
});

describe("the end", () => {
    it("comes when one Player is left, who wins", () => {
        let state = game(["Anna", "Ben"], { lives: 1 });
        state = place(state, "e3", 0);
        expect(state.round!.over).toBe(true);
        expect(winners(state.players)).toEqual(["Ben"]);
    });

    it("lets a single Player play until the lives are gone", () => {
        let state = game(["Anna"], { lives: 2 });
        state = place(state, "e3", 0);
        expect(state.round!.over).toBe(false);
        expect(place(next(state), "e3", 0).round!.over).toBe(true);
    });

    it("comes when nothing is left to offer", () => {
        let state = game();
        for (let i = 2; i <= 12; i++) {
            state = place(state, `e${i}`, i - 1);
            if (i < 12) state = next(state);
        }
        expect(state.round!.over).toBe(true);
        expect(winners(state.players)).toEqual(["Anna", "Ben"]);
    });

    it("gives everybody their lives back in the next round", () => {
        let state = place(game(), "e3", 0);
        state = applyHostAction(state, { type: "finish" }, 4000);
        state = applyHostAction(state, { type: "start", number: 2, listId: "l" }, 5000, list, same);
        expect(state.players.map((p) => p.lives)).toEqual([3, 3]);
        expect(state.round!.turn.playerId).toBe("p1");
    });
});

describe("what others see", () => {
    it("shows no value until the Host uncovers them, and never that of a wrong or asked entry", () => {
        const state = place(game(), "e3", 0);
        const hidden = toRangeleiScreen("Abend", 1, state, 2000);
        expect(JSON.stringify(hidden)).not.toMatch(/100 m|98 m|"value":\s*\d/);
        const shown = applyHostAction(state, { type: "settings", settings: { ...state.settings, reveal: true } }, 2000);
        const ranking = toPlayerView(1, shown, "Ben", 2000).round!.ranking;
        expect(ranking.map((row) => [row.mark, row.value])).toEqual([
            ["wrong", null],
            ["", "100 m"],
        ]);
    });
});
