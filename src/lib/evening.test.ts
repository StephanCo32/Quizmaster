import { describe, expect, it } from "vitest";
import { ceremony, eveningRanking } from "./evening";

const game = (players: Record<string, number>) => ({
    kind: "duell" as const,
    title: "Spiel",
    unit: "",
    players: Object.entries(players).map(([name, value]) => ({ name, value })),
});

describe("eveningRanking", () => {
    it("counts beaten opponents across games and merges names regardless of case", () => {
        const rows = eveningRanking([game({ Anna: 5, Ben: 3, Cem: 1 }), game({ "anna ": 0, Ben: 900, Cem: 100 })]);
        expect(rows).toEqual([
            { name: "Ben", beaten: 3, wins: 1, games: 2 },
            { name: "Anna", beaten: 2, wins: 1, games: 2 },
            { name: "Cem", beaten: 1, wins: 0, games: 2 },
        ]);
    });

    it("gives a shared win to everybody on top", () => {
        expect(eveningRanking([game({ Anna: 4, Ben: 4 })]).map((row) => [row.wins, row.beaten])).toEqual([
            [1, 0],
            [1, 0],
        ]);
    });
});

describe("ceremony", () => {
    it("shares places and names the best of each game", () => {
        const result = ceremony([game({ Anna: 4, Ben: 4, Cem: 1 }), { ...game({ Cem: 2 }), kind: "zeit" as const }]);
        expect(result.rows.map((row) => [row.name, row.place])).toEqual([
            ["Anna", 1],
            ["Ben", 1],
            ["Cem", 3],
        ]);
        expect(result.titles).toEqual([
            { title: "Geld-Champion", names: ["Anna", "Ben"] },
            { title: "Buzzer-Champion", names: ["Cem"] },
        ]);
    });
});
