import { describe, expect, it } from "vitest";
import { parseTopicCsv, STARTER_TOPICS, topicSchema, toTopicCsv } from "./topics";

const terms = (title: string) => STARTER_TOPICS.find((topic) => topic.title.startsWith(title))!.terms;

describe("topics", () => {
    it("starts with a set that is valid and keeps its own promises", () => {
        for (const topic of STARTER_TOPICS) {
            expect(topicSchema.safeParse(topic).success, topic.title).toBe(true);
            expect(new Set(topic.terms).size, topic.title).toBe(topic.terms.length);
            expect(topic.terms.length, topic.title).toBeGreaterThanOrEqual(5);
        }
        expect(STARTER_TOPICS.length).toBeGreaterThanOrEqual(40);
        for (const [start, letter] of [
            ["Vogel", /h/gi],
            ["Tier mit 2 „F“", /f/gi],
            ["Tier mit 2 „K“", /k/gi],
        ] as const)
            for (const animal of terms(start)) expect(animal.match(letter), animal).toHaveLength(2);
        for (const word of [...terms("Land"), ...terms("Körperteil"), ...terms("Farbe")]) expect(word).toHaveLength(4);
        for (const animal of terms("Tier mit genau")) expect(animal).toHaveLength(3);
        for (const [start, letter] of [
            ["Obst", "A"],
            ["Hauptstadt", "B"],
            ["Beruf", "K"],
            ["Wort", "Haus"],
            ["Kleidung", "S"],
            ["Obst, das mit „B“", "B"],
            ["Stadt", "Z"],
        ])
            for (const word of terms(start)) expect(word.startsWith(letter), word).toBe(true);
    });

    it("comes back from CSV as it went in, and names bad lines", () => {
        const two = STARTER_TOPICS.slice(0, 2);
        expect(parseTopicCsv(toTopicCsv(two)).topics).toEqual(two);
        expect(parseTopicCsv("Thema;Begriff 1\nOhne Begriffe;\nGut;Ja")).toMatchObject({ invalidLines: [2] });
        expect(parseTopicCsv("irgendwas\nx").missingHeader).toBe(true);
    });
});
