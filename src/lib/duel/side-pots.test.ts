import { describe, expect, it } from "vitest";
import {
    potContenders,
    potGains,
    splitPot,
    toDuelScreen,
    applyDuelAction,
    createDuelState,
    type DuelAction,
    type DuelPlayer,
    type DuelState,
} from "./game";

// [money left, stake, folded]
function table(...seats: [number, number, boolean?][]): DuelPlayer[] {
    return seats.map(([money, stake, folded = false], index) => ({
        id: `p${index + 1}`,
        name: `P${index + 1}`,
        color: "#fff",
        money,
        stake,
        folded,
    }));
}
const money = (players: DuelPlayer[]) => players.map((player) => player.money);
const stakes = (players: DuelPlayer[]) => players.map((player) => player.stake);

describe("side pots", () => {
    it("leaves a pot alone when nobody is all-in", () => {
        const paid = splitPot(table([50, 100], [50, 100], [70, 30]), ["p1"]);
        expect([money(paid.players), paid.pot]).toEqual([[280, 50, 70], 0]);
    });

    it("gives a short all-in only the matched part and keeps the rest for the others", () => {
        const paid = splitPot(table([0, 100], [200, 300], [500, 300]), ["p1"]);
        expect([money(paid.players), stakes(paid.players), paid.pot]).toEqual([[300, 200, 500], [0, 200, 200], 400]);
        const second = splitPot(paid.players, ["p3"]);
        expect([money(second.players), second.pot]).toEqual([[300, 200, 900], 0]);
    });

    it("returns what nobody else matched", () => {
        const paid = splitPot(table([0, 100], [200, 300]), ["p1"]);
        expect([money(paid.players), stakes(paid.players), paid.pot]).toEqual([[200, 400], [0, 0], 0]);
    });

    it("gives the leftover to the only one still in, also what a folder put in above the limit", () => {
        const paid = splitPot(table([0, 100], [50, 300], [80, 200, true]), ["p1"]);
        expect([money(paid.players), paid.pot]).toEqual([[300, 350, 80], 0]);
    });

    it("returns the excess when everyone who had it folded", () => {
        const paid = splitPot(table([0, 10], [400, 100, true]), ["p1"]);
        expect([money(paid.players), paid.pot]).toEqual([[20, 490], 0]);
    });

    it("splits a tie between a short and a full stake layer by layer", () => {
        // P1 is all-in with 100, P2 covers 300, P3 lost 300. First layer 300 is shared, the 400 above is P2's.
        const paid = splitPot(table([0, 100], [10, 300], [10, 300]), ["p1", "p2"]);
        expect([money(paid.players), paid.pot]).toEqual([[150, 560, 10], 0]);
    });

    it("does not let someone without a claim win the leftover", () => {
        const players = table([0, 100], [0, 300], [500, 300], [900, 0]);
        const paid = splitPot(players, ["p1"]);
        expect(potContenders(paid.players, true).map((player) => player.id)).toEqual(["p2", "p3"]);
        expect(potContenders(players).map((player) => player.id)).toEqual(["p1", "p2", "p3", "p4"]);
    });

    it("refuses a winner who has nothing in the pot and nothing left", () => {
        expect(() => splitPot(table([0, 0], [10, 20]), ["p1"])).toThrow("nichts im Topf");
    });

    it("runs through a whole round and can be taken back", () => {
        let ids = 0;
        let state: DuelState = createDuelState(["Anna", "Ben", "Carla"], 500, () => `p${++ids}`);
        const play = (action: DuelAction) => {
            state = applyDuelAction(state, action);
        };
        play({ type: "set-money", playerId: "p1", money: 100 });
        play({ type: "bet", playerId: "p1", amount: 100 });
        play({ type: "bet", playerId: "p2", amount: 300 });
        play({ type: "bet", playerId: "p3", amount: 300 });
        const before = toDuelScreen("x", 1, state);
        play({ type: "award-pot", winnerIds: ["p1"] });
        expect([state.pot, state.sidePot]).toEqual([400, true]);
        expect(potGains(before, toDuelScreen("x", 2, state))).toEqual({ p1: 300 });
        expect(() => play({ type: "end-round" })).toThrow("Topf");
        play({ type: "award-pot", winnerIds: ["p2"] });
        expect([state.pot, state.sidePot, money(state.players)]).toEqual([0, false, [300, 600, 200]]);
        play({ type: "undo" });
        play({ type: "undo" });
        expect([state.pot, state.sidePot, stakes(state.players)]).toEqual([700, undefined, [100, 300, 300]]);
    });

    it("can hand the leftover back instead", () => {
        let ids = 0;
        let state: DuelState = createDuelState(["Anna", "Ben", "Carla"], 500, () => `p${++ids}`);
        for (const action of [
            { type: "set-money", playerId: "p1", money: 100 },
            { type: "bet", playerId: "p1", amount: 100 },
            { type: "bet", playerId: "p2", amount: 300 },
            { type: "bet", playerId: "p3", amount: 300 },
            { type: "award-pot", winnerIds: ["p1"] },
            { type: "refund" },
        ] as DuelAction[])
            state = applyDuelAction(state, action);
        expect([state.pot, state.sidePot, money(state.players)]).toEqual([0, false, [300, 400, 400]]);
    });
});
