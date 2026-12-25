import { describe, expect, it } from "vitest";
import {
    amountToCall,
    applyDuelAction,
    chipsInPlay,
    closestIds,
    createDuelState,
    parseNumber,
    toDuelScreen,
    type DuelAction,
    type DuelState,
    type RoundQuestion,
} from "./game";
import { parseQuestionLines, SAMPLE_QUESTIONS } from "./questions";

const question: RoundQuestion = {
    questionId: "q1",
    prompt: "Wie viele?",
    answer: "42",
    unit: "Stück",
    hints: ["gerade", "unter 50"],
};

function game() {
    let next = 0;
    return createDuelState(["Ada", "Bea", "Cid"], 100, () => `p${++next}`);
}

function play(state: DuelState, ...actions: DuelAction[]) {
    return actions.reduce(
        (current, action) => applyDuelAction(current, action, action.type === "select-question" ? question : undefined),
        state,
    );
}

const total = (state: DuelState) => state.pot + state.players.reduce((sum, player) => sum + player.money, 0);

describe("Duell um die Geld", () => {
    it("never shows the public screen anything the Host has not revealed", () => {
        let state = play(game(), { type: "select-question", questionId: "q1" });
        expect(toDuelScreen("Abend", 1, state).question).toBeNull();

        state = play(state, { type: "show-hint" });
        const screen = toDuelScreen("Abend", 2, state);
        expect(screen.question).toEqual({ prompt: "Wie viele?", unit: "Stück", hints: ["gerade"], answer: null });
        expect(JSON.stringify(screen)).not.toContain("unter 50");
        expect(JSON.stringify(screen)).not.toContain('"42"');

        expect(toDuelScreen("Abend", 3, play(state, { type: "show-answer" })).question?.answer).toBe("42");
    });

    it("moves stakes into the pot, treats too high a bet as all-in and pays the winner", () => {
        const state = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "ante", amount: 10 },
            { type: "bet", playerId: "p1", amount: 500 },
            { type: "bet", playerId: "p2", amount: 20 },
        );
        expect(state.pot).toBe(140);
        expect(state.players[0]).toMatchObject({ money: 0, stake: 100 });

        const paid = play(state, { type: "award-pot", winnerIds: ["p2"] });
        expect(paid.players.map((player) => player.money)).toEqual([0, 210, 90]);
        expect(paid.players.every((player) => player.stake === 0)).toBe(true);
        expect(total(paid)).toBe(300);
    });

    it("knows what it costs to call, capped at what a Player still has", () => {
        let state = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "set-money", playerId: "p3", money: 15 },
            { type: "bet", playerId: "p1", amount: 40 },
        );
        expect(state.players.map((player) => amountToCall(state.players, player))).toEqual([0, 40, 15]);

        state = play(state, { type: "bet", playerId: "p2", amount: amountToCall(state.players, state.players[1]) });
        expect(amountToCall(state.players, state.players[1])).toBe(0);
    });

    it("splits the pot without losing a euro", () => {
        const state = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "bet", playerId: "p3", amount: 25 },
            { type: "award-pot", winnerIds: ["p1", "p2"] },
        );
        expect(state.players.map((player) => player.money)).toEqual([113, 112, 75]);
    });

    it("returns stakes and undoes the last step", () => {
        const before = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "bet", playerId: "p1", amount: 30 },
        );
        expect(play(before, { type: "refund" }).players[0].money).toBe(100);

        const undone = play(before, { type: "bet", playerId: "p2", amount: 5 }, { type: "undo" });
        expect(undone).toEqual(before);
    });

    it("keeps money on the table until it is paid out", () => {
        const state = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "bet", playerId: "p1", amount: 1 },
        );
        expect(() => play(state, { type: "end-round" })).toThrow();
        expect(() => play(state, { type: "select-question", questionId: "q1" })).toThrow();
        expect(() => play(game(), { type: "undo" })).toThrow();
    });
});

describe("written answers", () => {
    it("reads German numbers", () => {
        expect(["8.849", "1,5", "ca. 300 Meter", "42 195", "1.5", "keine Ahnung"].map(parseNumber)).toEqual([
            8849,
            1.5,
            300,
            42195,
            1.5,
            null,
        ]);
    });

    it("finds the closest Player still in the round and hides answers until the reveal", () => {
        let state = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "set-guess", playerId: "p1", guess: "40" },
            { type: "set-guess", playerId: "p2", guess: "44" },
            { type: "set-guess", playerId: "p3", guess: "42" },
            { type: "fold", playerId: "p3", folded: true },
        );
        expect(closestIds(state.players, "42")).toEqual(["p1", "p2"]);
        expect(toDuelScreen("Abend", 1, state).players.map((player) => player.guess)).toEqual(["", "", ""]);

        state = play(state, { type: "show-answer" });
        expect(toDuelScreen("Abend", 2, state).closestIds).toEqual(["p1", "p2"]);
        expect(play(state, { type: "end-round" }).players[0].guess).toBe("");
    });

    it("only finishes a game once the pot is gone", () => {
        const state = play(game(), { type: "select-question", questionId: "q1" }, { type: "ante", amount: 5 });
        expect(() => play(state, { type: "finish", finished: true })).toThrow();
        expect(
            toDuelScreen("Abend", 1, play(state, { type: "refund" }, { type: "finish", finished: true })).finished,
        ).toBe(true);
    });
});

describe("question import", () => {
    it("reads one question per line and reports incomplete lines", () => {
        const { questions, invalidLines } = parseQuestionLines(
            "Wie hoch? | 8849 | Meter | hoch | sehr hoch\n\nOhne Antwort\n",
        );
        expect(questions).toEqual([
            {
                prompt: "Wie hoch?",
                answer: "8849",
                unit: "Meter",
                hints: ["hoch", "sehr hoch"],
                category: "",
                explanation: "",
                source: "",
            },
        ]);
        expect(invalidLines).toEqual([3]);
    });

    it("ships usable sample questions", () => {
        expect(SAMPLE_QUESTIONS).toHaveLength(21);
        expect(
            SAMPLE_QUESTIONS.every((sample) => sample.hints.length === 2 && parseNumber(sample.answer) !== null),
        ).toBe(true);
    });
});

describe("wheel, categories and chips", () => {
    const sport: RoundQuestion = { ...question, category: "Sport" };
    const spin = (wheel: string[]) =>
        applyDuelAction(game(), { type: "select-question", questionId: "q1", wheel }, sport);

    it("keeps the category off the screen until the wheel has shown it", () => {
        const state = spin(["Natur", "Sport"]);
        const screen = toDuelScreen("Abend", 1, state);
        expect(screen.wheel).toEqual({ key: "q1", segments: ["Natur", "Sport"], index: 1 });
        expect(screen.category).toBeNull();
        expect(screen.question).toBeNull();

        const shown = toDuelScreen("Abend", 2, play(state, { type: "show-question" }));
        expect(shown.wheel).toBeNull();
        expect(shown.category).toBe("Sport");
    });

    it("refuses a question that is not from a category on the wheel", () => {
        expect(() => spin(["Natur"])).toThrow();
    });

    it("keeps the chosen categories and chip values through an undo", () => {
        const state = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "set-categories", categories: ["Sport"] },
            { type: "set-chips", chips: [0, 2, 0, 0, 50, 0, 0] },
            { type: "undo" },
        );
        expect(state.categories).toEqual(["Sport"]);
        expect(state.chips).toEqual([0, 2, 0, 0, 50, 0, 0]);
        expect(state.round).toBeNull();
        expect(chipsInPlay(state.chips).map((chip) => [chip.name, chip.value])).toEqual([
            ["Rot", 2],
            ["Schwarz", 50],
        ]);
        expect(play(state, { type: "set-categories", categories: null }).categories).toBeUndefined();
    });
});

describe("repeating old questions", () => {
    it("keeps the setting through an undo", () => {
        const state = play(
            game(),
            { type: "select-question", questionId: "q1" },
            { type: "set-repeat", repeat: true },
            { type: "undo" },
        );
        expect(state.repeat).toBe(true);
        expect(state.round).toBeNull();
    });
});
