import { describe, expect, test } from "vitest";
import { bookmarklet, fromAmazon, IMPORT_KEY } from "./amazon";
import { itemSchema, parseEuros, parseItemCsv, STARTER_ITEMS, toItemCsv } from "./items";

describe("prices", () => {
    test("German and plain writing", () => {
        expect(["14,99€", "1.299,00 €", "1.549", "13", "679.99", "", "gratis"].map(parseEuros)).toEqual([
            15,
            1299,
            1549,
            13,
            680,
            null,
            null,
        ]);
    });
});

describe("starter items", () => {
    test("are all valid, with a drawing and a source", () => {
        for (const item of STARTER_ITEMS) {
            expect(itemSchema.parse(item)).toEqual(item);
            expect(item.source).not.toBe("");
        }
    });
});

describe("CSV", () => {
    test("what is written is read again", () => {
        const items = STARTER_ITEMS.slice(0, 3);
        expect(parseItemCsv(toItemCsv(items))).toEqual({ items, invalidLines: [], missingHeader: false });
    });

    test("only name and value are needed; a bad line is named", () => {
        const result = parseItemCsv('Name,Wert,Sterne\nVase,"12,50","3,3"\nOhne Wert,,\n');
        expect(result.items).toMatchObject([{ title: "Vase", value: 13, stars: 3.5, picture: "" }]);
        expect(result.invalidLines).toEqual([3]);
    });

    test("a file without the columns is refused", () => {
        expect(parseItemCsv("Ding;Preis\nVase;12").missingHeader).toBe(true);
    });
});

describe("Amazon import", () => {
    const page = {
        name: "vileda Spülbecken Organizer",
        price: "14,99€",
        stars: "4,5 von 5 Sternen",
        ratings: "(355)",
        image: "https://m.media-amazon.com/images/W/BW_X-T4/images/I/71EEYhq2k9L._AC_SL1500_.jpg",
        text: "Ordnung am Becken",
        url: "https://www.amazon.de/vileda-Sp%C3%BClbecken/dp/B0DNFLBW3Z/?_encoding=UTF8&pd_rd_w=3H&th=1",
    };
    const hash = (data: unknown) => IMPORT_KEY + encodeURIComponent(JSON.stringify(data));

    test("fills the form", () => {
        expect(fromAmazon(hash(page))).toEqual({
            title: "vileda Spülbecken Organizer",
            description: "Ordnung am Becken",
            picture: "https://m.media-amazon.com/images/I/71EEYhq2k9L._AC_SL600_.jpg",
            stars: 4.5,
            ratings: 355,
            value: 15,
            source: "https://www.amazon.de/dp/B0DNFLBW3Z",
        });
    });

    test("missing parts stay empty", () => {
        expect(fromAmazon(hash({ name: "Ding", image: "javascript:alert(1)", url: "x" }))).toEqual({
            title: "Ding",
            description: "",
            picture: "",
            stars: 0,
            ratings: 0,
            source: "",
        });
    });

    test("anything else is ignored", () => {
        for (const bad of ["", "#x", `${IMPORT_KEY}%E0%A4`, hash(null), hash({ price: "3" })])
            expect(fromAmazon(bad)).toBeNull();
    });

    test("the bookmarklet is one line of code that opens the item page", () => {
        const code = bookmarklet("https://example.invalid");
        expect(code).toMatch(/^javascript:/);
        expect(code).not.toContain("\n");
        expect(code).toContain("https://example.invalid/host/hammer#amazon=");
        expect(() => new Function(code.slice("javascript:".length))).not.toThrow();
    });
});
