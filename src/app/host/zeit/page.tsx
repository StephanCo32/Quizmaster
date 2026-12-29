import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ZeitGameList } from "@/components/zeit/game-list";
import { GameShell } from "@/components/party-game/game-shell";
import { getHost } from "@/lib/host/session";
import { listTimeGames } from "@/lib/zeit/store";

export const metadata: Metadata = { title: "Zeitauktion" };

export default async function ZeitHomePage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/zeit");
    const games = await listTimeGames(host.id);
    return (
        <GameShell kind="zeit">
            <ZeitGameList
                initialGames={games.map((game) => ({
                    id: game.id,
                    title: game.title,
                    summary: `${game.state.players.map((player) => player.name).join(", ") || "noch niemand"} · ${game.state.history.length}/${game.state.rounds} Runden`,
                }))}
            />
        </GameShell>
    );
}
