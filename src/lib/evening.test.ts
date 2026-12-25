import { describe, expect, it } from "vitest";
import { eveningRanking } from "./evening";

const game = (players: Record<string, number>) => ({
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
