import { describe, expect, it } from "vitest";
import { eveningRanking, ranked } from "./evening";

const game = (players: Record<string, number>) => ({
    kind: "duell" as const,
    title: "Spiel",
    unit: "",
    players: Object.entries(players).map(([name, value]) => ({ name, value })),
});

describe("evening ranking at the edges", () => {
    it("is empty without games and with empty games", () => {
        expect(eveningRanking([])).toEqual([]);
        expect(eveningRanking([game({})])).toEqual([]);
    });

    it("gives no win for playing alone", () => {
        expect(eveningRanking([game({ Anna: 7 })])).toEqual([{ name: "Anna", beaten: 0, wins: 0, games: 1 }]);
    });

    it("counts somebody who only joined one of the games", () => {
        const rows = eveningRanking([game({ Anna: 2, Ben: 1 }), game({ Anna: 0, Ben: 5, Cem: 9 })]);
        // Equal points: the one with a win comes first.
        expect(rows.map((row) => [row.name, row.beaten, row.wins, row.games])).toEqual([
            ["Cem", 2, 1, 1],
            ["Anna", 1, 1, 2],
            ["Ben", 1, 0, 2],
        ]);
    });

    it("ranks debts and ties by value, then by name the German way", () => {
        expect(ranked(game({ Zoe: 0, Ärmel: 0, Ben: -3 }).players).map((player) => player.name)).toEqual([
            "Ärmel",
            "Zoe",
            "Ben",
        ]);
    });
});
