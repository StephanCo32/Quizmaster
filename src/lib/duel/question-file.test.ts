import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { closestIds, parseNumber } from "./game";
import { parseQuestionCsv, SAMPLE_QUESTIONS } from "./questions";

// The ready-made questions in docs/ have to import as they are.
describe("docs/fragen/schaetzfragen.csv", () => {
    const { questions, invalidLines, missingHeader } = parseQuestionCsv(
        readFileSync("docs/fragen/schaetzfragen.csv", "utf8"),
    );

    it("imports every line", () => {
        expect(missingHeader).toBe(false);
        expect(invalidLines).toEqual([]);
        expect(questions.length).toBeGreaterThan(60);
    });

    it("has answers the app can compare and asks nothing twice", () => {
        expect(questions.filter((question) => parseNumber(question.answer) === null)).toEqual([]);
        const prompts = [...questions, ...SAMPLE_QUESTIONS].map((question) => question.prompt);
        expect(new Set(prompts).size).toBe(prompts.length);
    });

    it("finds the exact answer closest", () => {
        const player = { id: "a", name: "A", color: "#fff", money: 1, stake: 0, folded: false };
        for (const question of questions)
            expect(closestIds([{ ...player, guess: question.answer }], question.answer)).toEqual(["a"]);
    });
});
