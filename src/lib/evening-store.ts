import "server-only";
import { listGames } from "@/lib/duel/store";
import { ranking } from "@/lib/hammer/game";
import { listHammerGames } from "@/lib/hammer/store";
import { ceremony, type GameStanding } from "@/lib/evening";
import { partyHost } from "@/lib/party-game/store";
import { getHostPartySnapshot, listHostParties } from "@/lib/host/parties";
import { listCallGames } from "@/lib/leitung/store";
import { winners } from "@/lib/rangelei/game";
import { listRankGames } from "@/lib/rangelei/store";
import { listTimeGames } from "@/lib/zeit/store";
import { scores } from "@/lib/wall/game";
import { listWallGames } from "@/lib/wall/store";

// An evening that runs past midnight still counts as one.
const HOURS = 18;

export async function tonightsGames(hostId: string, { publicOnly = false } = {}): Promise<GameStanding[]> {
    const since = Date.now() - HOURS * 3_600_000;
    const [parties, duels, auctions, lines, blocks, ladders, fields] = await Promise.all([
        listHostParties(hostId),
        listGames(hostId),
        listTimeGames(hostId),
        listCallGames(hostId),
        listHammerGames(hostId),
        listRankGames(hostId),
        listWallGames(hostId),
    ]);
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
                return {
                    kind: "quizmaster" as const,
                    title: `Quizmaster ${party.party_code}`,
                    unit: "Punkte",
                    players,
                };
            }),
    );
    const games = duels
        .filter((duel) => recent(duel.created_at) && duel.state.roundNumber > 0)
        .map((duel) => ({
            kind: "duell" as const,
            title: duel.title,
            unit: "€",
            players: duel.state.players.map((player) => ({ name: player.name, value: player.money + player.stake })),
        }));
    const buzzed = auctions
        .filter((game) => recent(game.created_at) && game.state.history.length > 0)
        .filter((game) => !publicOnly || game.state.showWinner || game.state.finished)
        .map((game) => ({
            kind: "zeit" as const,
            title: `Zeitauktion: ${game.title}`,
            unit: "gewonnene Runden",
            players: game.state.players.map((player) => ({ name: player.name, value: player.wins })),
        }));
    const called = lines
        .filter((game) => recent(game.created_at) && game.state.roundsPlayed > 0)
        .map((game) => ({
            kind: "leitung" as const,
            title: `Heiße Leitung: ${game.title}`,
            unit: "€",
            players: game.state.players.filter((p) => !p.out).map((p) => ({ name: p.name, value: p.money })),
        }));
    // The worth of the goods counts, so an auction only appears once it has been settled.
    const hammered = blocks
        .filter((game) => recent(game.created_at) && game.state.sold.length > 0)
        .filter((game) => game.state.reveal && game.state.reveal.shown >= game.state.sold.length)
        .map((game) => ({
            kind: "hammer" as const,
            title: `Unter dem Hammer: ${game.title}`,
            unit: "€",
            players: ranking(game.state).map((p) => ({ name: p.name, value: p.total })),
        }));
    // Lives start anew each round, so the last finished one is what a game is remembered by.
    const ranked = ladders
        .filter((game) => recent(game.created_at) && game.state.round?.over)
        .map((game) => ({
            kind: "rangelei" as const,
            title: `Rangelei: ${game.title}`,
            unit: "Leben",
            players: game.state.players
                .filter((p) => !p.out)
                .map((p) => ({ name: p.name, value: winners(game.state.players).includes(p.name) ? p.lives : 0 })),
        }));
    // Only the last game of a match counts, and only if it was played to the end.
    const walled = fields
        .filter((game) => recent(game.created_at) && game.state.game?.phase === "over" && !game.state.game.aborted)
        .map((game) => ({
            kind: "revier" as const,
            title: `Revier: ${game.title}`,
            unit: "Felder",
            players: scores(game.state.players, game.state.game!).map((score) => ({
                name: game.state.players.find((p) => p.id === score.playerId)!.name,
                value: score.total,
            })),
        }));
    // A room in which nobody has scored yet has not been played.
    return [
        ...quizzes.filter((quiz) => quiz.players.some((player) => player.value > 0)),
        ...games,
        ...buzzed,
        ...called,
        ...hammered,
        ...ranked,
        ...walled,
    ];
}

export async function ceremonyFor(partyId: string) {
    const hostId = await partyHost(partyId);
    return ceremony(hostId ? await tonightsGames(hostId) : []);
}
