import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DuelAdminShell } from "@/components/duel/admin-shell";
import { GameList } from "@/components/duel/game-list";
import { categoryNames } from "@/lib/duel/questions";
import { listCategories, listGames, listQuestions } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

export const metadata: Metadata = { title: "Duell um die Geld" };

export default async function DuelHomePage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/duell");
    const [games, questions, categories] = await Promise.all([
        listGames(host.id),
        listQuestions(host.id),
        listCategories(host.id),
    ]);
    const summaries = games.map((game) => ({
        id: game.id,
        title: game.title,
        summary: `${game.state.players.map((player) => player.name).join(", ")} · ${game.state.roundNumber} ${game.state.roundNumber === 1 ? "Frage" : "Fragen"} gespielt`,
    }));
    return (
        <DuelAdminShell>
            <GameList
                initialGames={summaries}
                questionCount={questions.length}
                lastNames={games[0]?.state.players.map((player) => player.name).join("\n") ?? ""}
                categoryNames={categoryNames(categories, questions)}
                lastChips={games[0]?.state.chips}
            />
        </DuelAdminShell>
    );
}
