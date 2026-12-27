import { describe, expect, test } from "vitest";
import {
    applyHostAction,
    applyPlayerAction,
    createHammerState,
    HammerRuleError,
    ranking,
    settle,
    toHammerScreen,
    toHostView,
    toPlayerView,
    type HammerState,
    type Item,
} from "./game";

const item = (id: string, value = 40): Item => ({
    id,
    title: `Ding ${id}`,
    description: "Ein Ding",
    picture: "",
    stars: 3.5,
    ratings: 12,
    value,
    source: "geheime Quelle",
});

let ids = 0;
const join = (state: HammerState, name: string) =>
    applyPlayerAction(state, name, { type: "join", name }, 0, () => `p${++ids}`);
const table = (...names: string[]) => names.reduce(join, createHammerState({ startMoney: 100 }));
const call = (state: HammerState, id = "a", value = 40, now = 0) =>
    applyHostAction(state, { type: "call", number: state.lots + 1, itemId: id }, now, item(id, value));
const bid = (state: HammerState, name: string, amount: number, now = 1000) =>
    applyPlayerAction(state, name, { type: "bid", number: state.lot!.number, amount }, now, () => "x");
const money = (state: HammerState) => Object.fromEntries(state.players.map((p) => [p.name, p.money]));

describe("bidding", () => {
    test("the countdown starts with the first bid and starts again with every bid", () => {
        let state = call(table("Anna", "Ben"));
        expect(state.lot!.endsAt).toBeNull();
        state = bid(state, "Anna", 5, 1000);
        expect(state.lot!.endsAt).toBe(10_000);
        state = bid(state, "Ben", 6, 8000);
        expect(state.lot!.endsAt).toBe(17_000);
    });

    test("when the time is up, the leader pays and owns it", () => {
        let state = bid(call(table("Anna", "Ben")), "Anna", 30);
        expect(settle(state, 9999)).toBe(state);
        state = settle(state, 10_000);
        expect(money(state)).toEqual({ Anna: 70, Ben: 100 });
        expect(state.lot!.status).toBe("sold");
        expect(state.sold).toMatchObject([{ id: "a", price: 30 }]);
        // A bid that arrives too late changes nothing.
        expect(bid(state, "Ben", 40, 10_001).sold).toHaveLength(1);
    });

    test("too low, too much, twice, or against yourself does not count", () => {
        const state = bid(call(table("Anna", "Ben")), "Anna", 30);
        expect(bid(state, "Ben", 30)).toBe(state);
        expect(bid(state, "Ben", 101)).toBe(state);
        expect(bid(state, "Anna", 40)).toBe(state);
        expect(bid(state, "Ben", 31).lot!.bids).toHaveLength(2);
    });

    test("all money may be bid", () => {
        const state = settle(bid(call(table("Anna")), "Anna", 100), 60_000);
        expect(money(state)).toEqual({ Anna: 0 });
    });

    test("without any bid the hammer sells nothing", () => {
        const state = applyHostAction(call(table("Anna")), { type: "hammer", number: 1 }, 0);
        expect(state.lot!.status).toBe("unsold");
        expect(state.sold).toEqual([]);
        // The same item may come up again.
        expect(call(state).lot!.status).toBe("open");
    });

    test("a double tap calls one lot and a running lot cannot be replaced", () => {
        const state = call(table("Anna"));
        expect(applyHostAction(state, { type: "call", number: 1, itemId: "a" }, 0, item("a"))).toBe(state);
        expect(() => call(state, "b")).toThrow(HammerRuleError);
    });

    test("a sold item cannot be called again", () => {
        const state = settle(bid(call(table("Anna")), "Anna", 5), 60_000);
        expect(() => call(state)).toThrow(HammerRuleError);
    });
});

describe("the Host steps in", () => {
    test("pause stops the clock and the bids, then runs on", () => {
        let state = bid(call(table("Anna", "Ben")), "Anna", 5, 0);
        state = applyHostAction(state, { type: "pause", paused: true }, 4000);
        expect(state.lot).toMatchObject({ endsAt: null, pausedLeft: 5000 });
        expect(bid(state, "Ben", 10, 5000)).toBe(state);
        expect(settle(state, 1_000_000)).toBe(state);
        state = applyHostAction(state, { type: "pause", paused: false }, 100_000);
        expect(state.lot!.endsAt).toBe(105_000);
    });

    test("cancel leaves no trace", () => {
        const state = applyHostAction(bid(call(table("Anna")), "Anna", 5), { type: "cancel", number: 1 }, 2000);
        expect(state).toMatchObject({ lot: null, lots: 0, sold: [] });
        expect(money(state)).toEqual({ Anna: 100 });
    });

    test("undo gives the money back, once", () => {
        let state = settle(bid(call(table("Anna")), "Anna", 30), 60_000);
        state = applyHostAction(state, { type: "undo", number: 1 }, 60_000);
        expect(money(state)).toEqual({ Anna: 100 });
        expect(state.sold).toEqual([]);
        expect(applyHostAction(state, { type: "undo", number: 1 }, 60_000)).toBe(state);
    });

    test("removing the leader hands the lead back and restarts the clock", () => {
        let state = bid(bid(call(table("Anna", "Ben")), "Anna", 5), "Ben", 10);
        const ben = state.players[1].id;
        state = applyHostAction(state, { type: "set-out", playerId: ben, out: true }, 5000);
        expect(state.lot!.bids).toHaveLength(1);
        expect(state.lot!.endsAt).toBe(14_000);
        expect(bid(state, "Ben", 20, 6000)).toBe(state);
        state = applyHostAction(state, { type: "set-out", playerId: ben, out: false }, 6000);
        expect(bid(state, "Ben", 20, 6000).lot!.bids).toHaveLength(2);
    });

    test("less money than the own bid takes the bid back", () => {
        let state = bid(call(table("Anna")), "Anna", 50);
        state = applyHostAction(state, { type: "adjust", playerId: state.players[0].id, money: 20 }, 2000);
        expect(state.lot).toMatchObject({ bids: [], endsAt: null });
    });

    test("a new start money moves everybody by the difference", () => {
        const spent = settle(bid(call(table("Anna", "Ben")), "Anna", 30), 60_000);
        const state = applyHostAction(
            spent,
            { type: "settings", settings: { ...spent.settings, startMoney: 150 } },
            60_000,
        );
        expect(money(state)).toEqual({ Anna: 120, Ben: 150 });
    });
});

describe("settling the evening", () => {
    const evening = () => {
        let state = table("Anna", "Ben");
        state = settle(bid(call(state, "a", 90), "Anna", 40), 60_000);
        return settle(bid(call(state, "b", 5, 60_000), "Ben", 50, 61_000), 120_000);
    };

    test("money left plus the worth of the goods decides", () => {
        expect(ranking(evening()).map((p) => [p.name, p.total])).toEqual([
            ["Anna", 150],
            ["Ben", 55],
        ]);
    });

    test("uncovered one by one, the ranking only at the end", () => {
        let state = applyHostAction(evening(), { type: "reveal", shown: 1 }, 130_000);
        let screen = toHammerScreen("t", 1, state, 130_000);
        expect(screen.reveal).toMatchObject({ shown: 1, total: 2, ranking: null, sale: { value: 90 } });
        expect(JSON.stringify(screen)).not.toContain('"value":5');
        state = applyHostAction(state, { type: "reveal", shown: 2 }, 130_000);
        screen = toHammerScreen("t", 1, state, 130_000);
        expect(screen.reveal!.ranking![0]).toMatchObject({ name: "Anna", total: 150 });
        expect(toPlayerView(1, state, "Ben", 130_000)).toMatchObject({ place: 2, you: { total: 55 } });
    });

    test("settling during a lot drops it", () => {
        const state = applyHostAction(bid(call(table("Anna")), "Anna", 5), { type: "reveal", shown: 0 }, 2000);
        expect(state).toMatchObject({ lot: null, lots: 0, sold: [] });
        expect(money(state)).toEqual({ Anna: 100 });
    });

    test("a tie shares the first place", () => {
        const state = applyHostAction(table("Anna", "Ben"), { type: "reveal", shown: 0 }, 0);
        expect(toPlayerView(1, state, "Ben", 0).place).toBe(1);
    });
});

describe("secrets", () => {
    test("neither the TV nor a phone learns the worth or the source before the end", () => {
        const state = bid(call(table("Anna", "Ben"), "a", 777), "Anna", 5);
        for (const view of [toHammerScreen("t", 1, state, 2000), toPlayerView(1, state, "Ben", 2000)]) {
            expect(JSON.stringify(view)).not.toContain("777");
            expect(JSON.stringify(view)).not.toContain("geheime Quelle");
        }
    });

    test("the Host view carries no seat keys", () => {
        expect(JSON.stringify(toHostView(1, table("Anna"), 0))).not.toContain('"token"');
    });

    test("the other Players' money is not on a phone or the TV", () => {
        let state = table("Anna", "Ben");
        state = applyHostAction(state, { type: "adjust", playerId: state.players[1].id, money: 4321 }, 0);
        expect(JSON.stringify(toPlayerView(1, state, "Anna", 0))).not.toContain("4321");
        expect(JSON.stringify(toHammerScreen("t", 1, state, 0))).not.toContain("4321");
    });
});
