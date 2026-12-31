import { describe, expect, it } from "vitest";
import { greetingLook, greetingWords } from "./greeting";

describe("greeting", () => {
    it("takes turns between the looks and shows every photograph in both", () => {
        const looks = Array.from({ length: 12 }, (_, shown) => greetingLook(shown, 6));
        expect(looks.slice(0, 4).map((look) => look.design)).toEqual(["card", "full", "card", "full"]);
        expect(new Set(looks.map((look) => `${look.design} ${look.photo}`)).size).toBe(12);
    });

    it("has other words on the special day only", () => {
        const content = {
            title: "Hallo",
            kicker: "Für dich",
            special: { day: "2027-01-01", title: "Frohes Neues", kicker: "Neujahr" },
        };
        expect(greetingWords(content, "2027-01-01")).toMatchObject({ title: "Frohes Neues", special: true });
        expect(greetingWords(content, "2027-01-02")).toEqual({ title: "Hallo", kicker: "Für dich", special: false });
    });
});
