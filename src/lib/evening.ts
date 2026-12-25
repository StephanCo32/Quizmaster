// One ranking over everything played tonight. Quiz points and Duell money are not comparable,
// so each game only counts how many opponents somebody left behind.
export type GameStanding = { title: string; unit: string; players: { name: string; value: number }[] };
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
