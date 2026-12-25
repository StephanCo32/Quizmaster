import "server-only";
import { listGames } from "@/lib/duel/store";
import type { GameStanding } from "@/lib/evening";
import { getHostPartySnapshot, listHostParties } from "@/lib/host/parties";

// An evening that runs past midnight still counts as one.
const HOURS = 18;

export async function tonightsGames(hostId: string): Promise<GameStanding[]> {
    const since = Date.now() - HOURS * 3_600_000;
    const [parties, duels] = await Promise.all([listHostParties(hostId), listGames(hostId)]);
    const recent = (created: string) => Date.parse(created) >= since;
    const quizzes = await Promise.all(
        parties
            .filter((party) => recent(party.created_at))
            .map(async (party) => {
                const snapshot = (await getHostPartySnapshot(hostId, party.party_id)) as {
                    roster?: { nickname: string; score: number; access_status: string }[];
                } | null;
                const players = (snapshot?.roster ?? [])
                    .filter((member) => member.access_status === "joined")
                    .map((member) => ({ name: member.nickname, value: member.score }));
                return { title: `Quizmaster ${party.party_code}`, unit: "Punkte", players };
            }),
    );
    const games = duels
        .filter((duel) => recent(duel.created_at) && duel.state.roundNumber > 0)
        .map((duel) => ({
            title: duel.title,
            unit: "€",
            players: duel.state.players.map((player) => ({ name: player.name, value: player.money + player.stake })),
        }));
    // A room in which nobody has scored yet has not been played.
    return [...quizzes.filter((quiz) => quiz.players.some((player) => player.value > 0)), ...games];
}
