import { describe, expect, it } from "vitest";
import { categoryNames, parseQuestionCsv, parseQuestionLines, questionSchema, toQuestionCsv } from "./questions";

describe("question CSV from other programs", () => {
    it("reads Excel's byte order mark, Windows line ends and tabs", () => {
        expect(parseQuestionCsv("\uFEFFFrage\tAntwort\r\nWie viele?\t7\r\n").questions[0]).toMatchObject({
            prompt: "Wie viele?",
            answer: "7",
        });
    });

    it("finds columns whose umlauts were typed as two characters, as a Mac does", () => {
        const csv = "Frage;Antwort;Erklärung\nWie viele?;7;Weil es so ist.\n".normalize("NFD");
        expect(parseQuestionCsv(csv).questions[0].explanation).toBe("Weil es so ist.");
    });

    it("ignores unknown columns, empty rows and missing trailing cells", () => {
        const { questions, invalidLines } = parseQuestionCsv(
            "Nr;Frage;Antwort;Kategorie\n1;Wie viele?;7\n;;;\n2;Und jetzt?;8;Natur;zu viel\n",
        );
        expect(questions.map((question) => question.category)).toEqual(["", "Natur"]);
        expect(invalidLines).toEqual([]);
    });

    it("counts lines correctly after a cell that spans several", () => {
        expect(parseQuestionCsv('Frage;Antwort\n"Zeile eins\nZeile zwei";1\nOhne;\n').invalidLines).toEqual([4]);
    });

    it("reports an unclosed quote instead of losing the file silently", () => {
        const { questions, invalidLines } = parseQuestionCsv(
            `Frage;Antwort\nGut;1\n"Kaputt;2\n${"Weiter;3\n".repeat(80)}`,
        );
        expect(questions).toHaveLength(1);
        expect(invalidLines).toEqual([3]);
    });

    it("refuses too long values and more than six hints", () => {
        const header = "Frage;Antwort;Kategorie;Hinweis 1;Hinweis 2;Hinweis 3;Hinweis 4;Hinweis 5;Hinweis 6;Hinweis 7";
        expect(parseQuestionCsv(`${header}\nA?;1;${"x".repeat(61)}\nB?;1;;a;b;c;d;e;f;g\n`).invalidLines).toEqual([
            2, 3,
        ]);
    });

    it("writes an empty library as just the header", () => {
        expect(parseQuestionCsv(toQuestionCsv([]))).toEqual({ questions: [], invalidLines: [], missingHeader: false });
    });

    it("copes with an empty file", () => {
        expect(parseQuestionCsv("").missingHeader).toBe(true);
    });
});

describe("typed question lines and categories", () => {
    it("needs a question and an answer, and skips empty hints", () => {
        const { questions, invalidLines } = parseQuestionLines("A? | 1 | | | Hinweis\n\nnur Frage\n | 2");
        expect(questions).toEqual([questionSchema.parse({ prompt: "A?", answer: "1", hints: ["Hinweis"] })]);
        expect(invalidLines).toEqual([3, 4]);
    });

    it("sorts categories the German way without blanks or doubles", () => {
        expect(categoryNames(["Zahlen", "Öl"], [{ category: "" }, { category: "Obst" }, { category: "Öl" }])).toEqual([
            "Obst",
            "Öl",
            "Zahlen",
        ]);
    });
});
