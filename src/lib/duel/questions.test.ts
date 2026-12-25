import { describe, expect, it } from "vitest";
import { parseQuestionCsv, SAMPLE_QUESTIONS, toQuestionCsv } from "./questions";

describe("question CSV", () => {
    it("reads back what it wrote, including quotes, semicolons and line breaks", () => {
        const tricky = {
            prompt: 'Wie lang ist "Faust"; Teil 1?',
            answer: "4612",
            unit: "Verse",
            category: "Bücher",
            hints: ["Zeile eins\nZeile zwei", "Über 4000."],
            explanation: 'Ein Satz; mit "Zitat".\nZweite Zeile.',
            source: "https://de.wikipedia.org/wiki/Faust",
        };
        expect(parseQuestionCsv(toQuestionCsv([tricky, ...SAMPLE_QUESTIONS])).questions).toEqual([
            tricky,
            ...SAMPLE_QUESTIONS,
        ]);
    });

    it("accepts commas and any column order", () => {
        const { questions } = parseQuestionCsv(
            'antwort,frage,Hinweis1\n206,"Wie viele Knochen, ungefähr?",Mehr als 100.\n',
        );
        expect(questions).toEqual([
            {
                prompt: "Wie viele Knochen, ungefähr?",
                answer: "206",
                unit: "",
                category: "",
                hints: ["Mehr als 100."],
                explanation: "",
                source: "",
            },
        ]);
    });

    it("names the lines it cannot use and a missing header", () => {
        expect(parseQuestionCsv("Frage;Antwort\nOhne Antwort;\n\nGut;1\n").invalidLines).toEqual([2]);
        expect(parseQuestionCsv("Wie viele?;7\n").missingHeader).toBe(true);
    });
});
