import type { GameKind } from "@/lib/party-game/types";

// One ranking over everything played tonight. Quiz points and Duell money are not comparable,
// so each game only counts how many opponents somebody left behind.
export type GameStanding = {
    kind: GameKind;
    title: string;
    unit: string;
    players: { name: string; value: number }[];
};
export type EveningRow = { name: string; beaten: number; wins: number; games: number };

export function ranked(players: GameStanding["players"]) {
    return [...players].sort((left, right) => right.value - left.value || left.name.localeCompare(right.name, "de"));
}

export function eveningRanking(games: GameStanding[]): EveningRow[] {
    const rows = new Map<string, EveningRow>();
    for (const game of games) {
        const best = Math.max(...game.players.map((player) => player.value));
        for (const player of game.players) {
            const key = player.name.trim().toLocaleLowerCase("de");
            const row = rows.get(key) ?? { name: player.name.trim(), beaten: 0, wins: 0, games: 0 };
            row.beaten += game.players.filter((other) => other.value < player.value).length;
            if (game.players.length > 1 && player.value === best) row.wins += 1;
            row.games += 1;
            rows.set(key, row);
        }
    }
    return [...rows.values()].sort(
        (left, right) =>
            right.beaten - left.beaten || right.wins - left.wins || left.name.localeCompare(right.name, "de"),
    );
}

export type CeremonyData = {
    rows: (EveningRow & { place: number })[];
    titles: { title: string; names: string[] }[];
};

const TITLES = {
    quizmaster: "Wortwitz-Champion",
    duell: "Geld-Champion",
    zeit: "Buzzer-Champion",
    leitung: "Leitungs-Champion",
    hammer: "Auktions-Champion",
    rangelei: "Rang-Champion",
    revier: "Revier-Champion",
} as const;

export function ceremony(games: GameStanding[]): CeremonyData {
    const ordered = eveningRanking(games);
    // Who is level shares a place, and the places after them stay free.
    const rows = ordered.map((row) => ({
        ...row,
        place: ordered.findIndex((other) => other.beaten === row.beaten && other.wins === row.wins) + 1,
    }));
    const titles = Object.entries(TITLES).flatMap(([kind, title]) => {
        const totals = new Map<string, { name: string; value: number }>();
        for (const player of games.filter((game) => game.kind === kind).flatMap((game) => game.players)) {
            const key = player.name.trim().toLocaleLowerCase("de");
            const total = totals.get(key) ?? { name: player.name.trim(), value: 0 };
            total.value += player.value;
            totals.set(key, total);
        }
        const best = Math.max(0, ...[...totals.values()].map((total) => total.value));
        const names = [...totals.values()].filter((total) => total.value === best).map((total) => total.name);
        return best > 0 ? [{ title, names }] : [];
    });
    return { rows, titles };
}
