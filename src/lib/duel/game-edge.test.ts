import { describe, expect, it } from "vitest";
import {
    amountToCall,
    applyDuelAction,
    closestIds,
    createDuelState,
    isOut,
    parseNumber,
    potGains,
    renamedSelection,
    repeatedName,
    toDuelScreen,
    type DuelAction,
    type DuelState,
    type RoundQuestion,
} from "./game";

const question: RoundQuestion = {
    questionId: "q1",
    prompt: "Wie kalt?",
    answer: "42",
    unit: "",
    hints: ["a", "b"],
    category: "Natur",
};

function game(names = ["Ada", "Bea", "Cid"], money = 100) {
    let next = 0;
    return createDuelState(names, money, () => `p${++next}`);
}

function play(state: DuelState, ...actions: DuelAction[]) {
    return actions.reduce(
        (current, action) => applyDuelAction(current, action, action.type === "select-question" ? question : undefined),
        state,
    );
}

const select: DuelAction = { type: "select-question", questionId: "q1" };
const bet = (playerId: string, amount: number): DuelAction => ({ type: "bet", playerId, amount });
const money = (state: DuelState) => state.players.map((player) => player.money);
const total = (state: DuelState) => state.pot + state.players.reduce((sum, player) => sum + player.money, 0);

describe("reading numbers", () => {
    it.each([
        ["8.849", 8849],
        ["1.000.000", 1_000_000],
        ["1 000 000", 1_000_000],
        ["1\u00a0000", 1000],
        ["1’000", 1000],
        ["1,5", 1.5],
        ["3.5", 3.5],
        ["0.125", 0.125],
        ["0,125", 0.125],
        ["1.234,5", 1234.5],
        ["-89,2", -89.2],
        ["−89,2", -89.2],
        ["–40", -40],
        ["ca. 300 Meter", 300],
        ["etwa 5-10", 5],
        ["007", 7],
    ])("reads %j", (text, value) => expect(parseNumber(text)).toBe(value));

    it.each(["", "  ", "keine Ahnung", "-", "…"])("finds nothing in %j", (text) =>
        expect(parseNumber(text)).toBeNull(),
    );

    it("compares negative answers the right way round", () => {
        const players = play(
            game(),
            select,
            { type: "set-guess", playerId: "p1", guess: "-80" },
            { type: "set-guess", playerId: "p2", guess: "80" },
        ).players;
        expect(closestIds(players, "−89,2")).toEqual(["p1"]);
    });

    it("ignores folded and unreadable guesses and keeps ties", () => {
        let state = play(
            game(),
            select,
            { type: "set-guess", playerId: "p1", guess: "40" },
            { type: "set-guess", playerId: "p2", guess: "44" },
            { type: "set-guess", playerId: "p3", guess: "42" },
        );
        state = play(state, { type: "fold", playerId: "p3", folded: true });
        expect(closestIds(state.players, "42")).toEqual(["p1", "p2"]);
        expect(closestIds(state.players, "Blau")).toEqual([]);
    });
});

describe("betting", () => {
    it("does not make folded Players pay the base stake", () => {
        const state = play(
            game(),
            select,
            { type: "fold", playerId: "p2", folded: true },
            { type: "ante", amount: 10 },
        );
        expect(money(state)).toEqual([90, 100, 90]);
        expect(state.pot).toBe(20);
    });

    it("refuses a base stake that nobody can pay, so that undo has nothing empty to take back", () => {
        const state = play(game(), select, { type: "ante", amount: 100 });
        expect(() => play(state, { type: "ante", amount: 10 })).toThrow("Niemand");
    });

    it("takes what is left when the base stake is higher", () => {
        const state = play(game(), { type: "set-money", playerId: "p1", money: 3 }, select, {
            type: "ante",
            amount: 10,
        });
        expect(state.players[0]).toMatchObject({ money: 0, stake: 3 });
        expect(state.pot).toBe(23);
        expect(isOut(state.players[0])).toBe(false);
    });

    it("refuses a bet from someone without money and from an unknown Player", () => {
        const state = play(game(), select, bet("p1", 100));
        expect(() => play(state, bet("p1", 1))).toThrow("kein Geld");
        expect(() => play(state, bet("nobody", 1))).toThrow("Unbekannt");
    });

    it("brings a folded Player back by betting", () => {
        const state = play(game(), select, { type: "fold", playerId: "p1", folded: true }, bet("p1", 5));
        expect(state.players[0].folded).toBe(false);
    });

    it("never asks for a negative amount", () => {
        const state = play(game(), select, bet("p1", 50));
        expect(state.players.map((player) => amountToCall(state.players, player))).toEqual([0, 50, 50]);
    });

    it("ends the finale screen when money is bet again", () => {
        const state = play(game(), { type: "finish", finished: true }, bet("p1", 5));
        expect(state.finished).toBe(false);
        expect(play(game(), { type: "finish", finished: true }, { type: "ante", amount: 5 }).finished).toBe(false);
        // Correcting a balance on the finale screen leaves it up.
        expect(
            play(game(), { type: "finish", finished: true }, { type: "set-money", playerId: "p1", money: 5 }).finished,
        ).toBe(true);
    });
});

describe("paying out", () => {
    it.each([
        [2, [56, 55]],
        [3, [41, 40, 40]],
    ])("splits an uneven pot among %i winners without losing a euro", (count, expected) => {
        const ids = ["p1", "p2", "p3"].slice(0, count as number);
        const state = play(
            game(["Ada", "Bea", "Cid", "Dan"], 100),
            select,
            bet("p4", 100),
            ...(count === 2 ? [bet("p1", 6), bet("p2", 5)] : [bet("p1", 7), bet("p2", 7), bet("p3", 7)]),
        );
        const paid = play(state, { type: "award-pot", winnerIds: ids });
        expect(total(paid)).toBe(400);
        const won = ids.map((id, index) => paid.players[index].money - state.players[index].money);
        expect(won).toEqual(count === 2 ? [56, 55] : [41, 40, 40]);
        expect(expected).toBeDefined();
    });

    it("pays a winner named twice only once", () => {
        const state = play(
            game(),
            select,
            { type: "ante", amount: 10 },
            { type: "award-pot", winnerIds: ["p1", "p1"] },
        );
        expect(money(state)).toEqual([120, 90, 90]);
    });

    it("refuses an empty pot and unknown winners", () => {
        expect(() => play(game(), select, { type: "award-pot", winnerIds: ["p1"] })).toThrow("leer");
        expect(() => play(game(), select, bet("p1", 5), { type: "award-pot", winnerIds: ["x"] })).toThrow("Unbekannt");
    });

    it("gives every stake back on refund, all-ins included", () => {
        const state = play(game(), select, bet("p1", 999), bet("p2", 30), { type: "refund" });
        expect(money(state)).toEqual([100, 100, 100]);
        expect(state.pot).toBe(0);
    });
});

describe("rounds and undo", () => {
    it("locks question changes while money is in the pot", () => {
        const state = play(game(), select, bet("p1", 5));
        for (const action of [select, { type: "end-round" }, { type: "finish", finished: true }] as DuelAction[])
            expect(() => play(state, action)).toThrow("Topf");
    });

    it("needs a running question for hints, answer, guesses and the timer", () => {
        const actions: DuelAction[] = [
            { type: "show-question" },
            { type: "show-hint" },
            { type: "show-answer" },
            { type: "set-guess", playerId: "p1", guess: "1" },
            { type: "start-timer", seconds: 30 },
            { type: "stop-timer" },
        ];
        for (const action of actions) expect(() => play(game(), action)).toThrow("keine Frage");
    });

    it("stops at the last hint and does not go below none", () => {
        const state = play(game(), select, { type: "show-hint" }, { type: "show-hint" });
        expect(() => play(state, { type: "show-hint" })).toThrow("Keine weiteren");
        expect(play(game(), select, { type: "hide-hint" }).round?.hintsShown).toBe(0);
    });

    it("does not count a question that was swapped before anyone saw it", () => {
        expect(play(game(), select, select, select).roundNumber).toBe(1);
        expect(play(game(), select, { type: "show-question" }, select).roundNumber).toBe(2);
    });

    it("can be undone step by step back to the start, but no further", () => {
        let state = play(game(), select, { type: "ante", amount: 10 }, { type: "award-pot", winnerIds: ["p1"] });
        state = play(state, { type: "undo" }, { type: "undo" }, { type: "undo" });
        expect({ ...state, history: [] }).toMatchObject({ pot: 0, round: null, usedQuestionIds: [] });
        expect(money(state)).toEqual([100, 100, 100]);
        expect(() => play(state, { type: "undo" })).toThrow("Nichts");
    });

    it("keeps at most 60 steps", () => {
        let state = play(game(["Ada", "Bea"], 1000), select);
        for (let i = 0; i < 70; i++) state = play(state, bet("p1", 1));
        expect(state.history).toHaveLength(60);
    });
});

describe("public screen", () => {
    it("shows written answers and who is closest only with the answer", () => {
        let state = play(game(), select, { type: "show-question" }, { type: "set-guess", playerId: "p1", guess: "41" });
        expect(JSON.stringify(toDuelScreen("x", 1, state))).not.toContain("41");
        expect(toDuelScreen("x", 1, state).closestIds).toEqual([]);
        state = play(state, { type: "show-answer" });
        expect(toDuelScreen("x", 2, state).players[0].guess).toBe("41");
        expect(toDuelScreen("x", 2, state).closestIds).toEqual(["p1"]);
    });

    it("never carries the history, the used questions or the settings", () => {
        const screen = JSON.stringify(toDuelScreen("x", 1, play(game(), select, { type: "set-repeat", repeat: true })));
        for (const word of ["history", "usedQuestionIds", "repeat", "Wie kalt"]) expect(screen).not.toContain(word);
    });
});

describe("pot winnings on the screen", () => {
    const screens = (...actions: DuelAction[]) => {
        const state = play(game(), select, { type: "ante", amount: 10 });
        return [toDuelScreen("x", 1, state), toDuelScreen("x", 2, play(state, ...actions))] as const;
    };

    it("names each winner's share", () => {
        expect(potGains(...screens({ type: "award-pot", winnerIds: ["p2"] }))).toEqual({ p2: 30 });
        expect(potGains(...screens({ type: "award-pot", winnerIds: ["p1", "p3"] }))).toEqual({ p1: 15, p3: 15 });
    });

    it("celebrates neither a refund, another bet, a correction nor an old state", () => {
        expect(potGains(...screens({ type: "refund" }))).toEqual({});
        expect(potGains(...screens(bet("p1", 5)))).toEqual({});
        expect(potGains(...screens({ type: "set-money", playerId: "p1", money: 500 }))).toEqual({});
        const [before, after] = screens({ type: "award-pot", winnerIds: ["p2"] });
        expect(potGains(before, { ...after, revision: 1 })).toEqual({});
    });
});

describe("names and categories", () => {
    it("spots a name used twice, whatever its case", () => {
        expect(repeatedName(["Anna", "Ben", " anna "])).toBe(" anna ");
        expect(repeatedName(["Jürgen", "JÜRGEN"])).toBe("JÜRGEN");
        expect(repeatedName(["Anna", "Ben"])).toBeUndefined();
    });

    it("carries a game's choice of categories through a rename or removal", () => {
        expect(renamedSelection(["Natur", "Sport"], "Natur", "Tiere")).toEqual(["Tiere", "Sport"]);
        expect(renamedSelection(["Natur", "Sport"], "Natur", "Sport")).toEqual(["Sport"]);
        expect(renamedSelection(["Natur", "Sport"], "Natur", "")).toEqual(["Sport"]);
        expect(renamedSelection(["Natur"], "Natur", "")).toBeUndefined();
    });
});
