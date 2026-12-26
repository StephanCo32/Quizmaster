import { describe, expect, it } from "vitest";
import { listSchema, parseListCsv, parseNumber, toListCsv } from "./lists";
import { STARTER_LISTS } from "./starters";

describe("parseNumber", () => {
    it("reads German and plain numbers", () => {
        expect(parseNumber("1.299,5")).toBe(1299.5);
        expect(parseNumber("3.700.000")).toBe(3700000);
        expect(parseNumber("2.92")).toBe(2.92);
        expect(parseNumber("viel")).toBeNull();
    });
});

describe("CSV", () => {
    it("groups rows by list and reports what it cannot use", () => {
        const csv =
            "Liste;Eintrag;Wert;Einheit\nTiere;Gepard;110;km/h\nTiere;Löwe;80\nTiere;;5\nTiere;Hase;70\nKurz;A;1";
        const { lists, invalidLines, shortLists } = parseListCsv(csv);
        expect(lists).toHaveLength(1);
        expect(lists[0]).toMatchObject({ title: "Tiere", unit: "km/h", top: "mehr" });
        expect(lists[0].entries).toHaveLength(3);
        expect(invalidLines).toEqual([4]);
        expect(shortLists).toEqual(["Kurz"]);
    });

    it("asks for the header", () => {
        expect(parseListCsv("Tiere;Gepard;110").missingHeader).toBe(true);
    });

    it("reads its own export again", () => {
        expect(parseListCsv(toListCsv(STARTER_LISTS)).lists).toEqual(STARTER_LISTS);
    });
});

describe("the starter lists", () => {
    it("are valid and name nothing twice", () => {
        for (const list of STARTER_LISTS) {
            expect(listSchema.safeParse(list).success).toBe(true);
            expect(new Set(list.entries.map((entry) => entry.name)).size).toBe(list.entries.length);
        }
    });
});
