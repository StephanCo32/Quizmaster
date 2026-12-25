import { describe, expect, it } from "vitest";
import {
    amountToCall,
    applyDuelAction,
    createDuelState,
    DuelRuleError,
    potGains,
    toDuelScreen,
    type DuelAction,
    type DuelState,
    type RoundQuestion,
} from "./game";
import { parseQuestionCsv, toQuestionCsv, type QuestionInput } from "./questions";

// Seeded, so that a failure can be replayed.
function random(seed: number) {
    return () => {
        seed = (seed + 0x6d2b79f5) | 0;
        let value = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
        return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
    };
}

const question: RoundQuestion = {
    questionId: "q",
    prompt: "Wie viele?",
    answer: "50",
    unit: "",
    hints: ["a", "b"],
    category: "Natur",
};
const total = (state: DuelState) => state.pot + state.players.reduce((sum, player) => sum + player.money, 0);
const table = ({ history, ...state }: DuelState) => {
    void history;
    return state;
};

function anyAction(state: DuelState, next: () => number): DuelAction {
    const pick = <T>(list: T[]) => list[Math.floor(next() * list.length)];
    const id = pick(state.players).id;
    const amount = 1 + Math.floor(next() * (next() < 0.1 ? 1000 : 60));
    return pick<DuelAction>([
        { type: "select-question", questionId: "q" },
        { type: "show-question" },
        { type: "show-hint" },
        { type: "hide-hint" },
        { type: "show-answer" },
        { type: "bet", playerId: id, amount },
        { type: "bet", playerId: id, amount },
        {
            type: "bet",
            playerId: id,
            amount: Math.max(
                1,
                amountToCall(
                    state.players,
                    state.players.find((player) => player.id === id)!,
                ),
            ),
        },
        { type: "ante", amount },
        { type: "fold", playerId: id, folded: next() < 0.6 },
        {
            type: "award-pot",
            winnerIds: state.players
                .filter(() => next() < 0.3)
                .map((player) => player.id)
                .concat(id),
        },
        { type: "award-pot", winnerIds: [id] },
        { type: "refund" },
        { type: "end-round" },
        { type: "set-guess", playerId: id, guess: String(amount) },
        { type: "start-timer", seconds: 30 },
        { type: "stop-timer" },
        { type: "finish", finished: next() < 0.5 },
        { type: "undo" },
    ]);
}

describe("random games", () => {
    it("never create or lose money, never go negative and always undo cleanly", () => {
        for (let seed = 1; seed <= 300; seed++) {
            const next = random(seed);
            const players = 2 + Math.floor(next() * 7);
            let ids = 0;
            let state = createDuelState(
                Array.from({ length: players }, (_, index) => `P${index}`),
                100,
                () => `p${++ids}`,
            );
            for (let step = 0; step < 200; step++) {
                const action = anyAction(state, next);
                const before = state;
                try {
                    state = applyDuelAction(before, action, question);
                } catch (error) {
                    // A refused move is fine; anything else is a crash.
                    if (!(error instanceof DuelRuleError))
                        throw new Error(`seed ${seed}, step ${step}, ${action.type}: ${(error as Error).message}`);
                    continue;
                }
                const where = `seed ${seed}, step ${step}, ${action.type}`;
                expect(state.pot, where).toBeGreaterThanOrEqual(0);
                for (const player of state.players)
                    expect(Math.min(player.money, player.stake), where).toBeGreaterThanOrEqual(0);
                expect(state.pot, where).toBe(state.players.reduce((sum, player) => sum + player.stake, 0));
                if (action.type !== "undo") {
                    expect(total(state), where).toBe(total(before));
                    expect(table(applyDuelAction(state, { type: "undo" })), where).toEqual(table(before));
                }
                // The screen builds from any state, and pot winnings never exceed the pot.
                const shown = toDuelScreen("x", step + 1, state);
                const won = Object.values(potGains(toDuelScreen("x", step, before), shown)).reduce(
                    (sum, gain) => sum + gain,
                    0,
                );
                expect(won, where).toBeLessThanOrEqual(before.pot);
            }
        }
    }, 60_000);

    it("reads back any question it writes to CSV", () => {
        const next = random(7);
        const letters = ["a", "B", "ü", "ß", " ", ";", ",", '"', "\n", "\t", "|", "€", "🎉", "'", "-", "="];
        const text = (max: number) =>
            Array.from({ length: 1 + Math.floor(next() * max) }, () => letters[Math.floor(next() * letters.length)])
                .join("")
                .trim() || "x";
        for (let round = 0; round < 500; round++) {
            const questions: QuestionInput[] = Array.from({ length: 3 }, () => ({
                prompt: text(30),
                answer: text(10),
                unit: next() < 0.5 ? "" : text(8),
                category: next() < 0.5 ? "" : text(8),
                hints: Array.from({ length: Math.floor(next() * 7) }, () => text(12)),
                explanation: next() < 0.5 ? "" : text(40),
                source: next() < 0.5 ? "" : text(20),
            }));
            const result = parseQuestionCsv(toQuestionCsv(questions));
            expect(result.invalidLines, `round ${round}`).toEqual([]);
            expect(result.questions, `round ${round}`).toEqual(questions);
        }
    });
});
