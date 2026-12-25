import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DuelAdminShell } from "@/components/duel/admin-shell";
import { eveningRanking, ranked } from "@/lib/evening";
import { tonightsGames } from "@/lib/evening-store";
import { getHost } from "@/lib/host/session";

export const metadata: Metadata = { title: "Abendwertung" };

export default async function EveningPage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/abend");
    const games = await tonightsGames(host.id);
    const overall = eveningRanking(games);
    const champions = overall.filter((row) => row.beaten === overall[0]?.beaten && row.wins === overall[0]?.wins);

    return (
        <DuelAdminShell>
            <div className="evening">
                <h1>
                    {games.length === 0
                        ? "Heute wurde noch nichts gespielt"
                        : `${champions.map((row) => row.name).join(" & ")} ${champions.length > 1 ? "führen" : "führt"} den Abend an`}
                </h1>
                <p>
                    Alle Spiele der letzten 18 Stunden. Für jeden Gegner, den man in einem Spiel hinter sich lässt, gibt
                    es einen Punkt.
                </p>
                {games.length > 0 && (
                    <ol className="evening-overall">
                        {overall.map((row) => (
                            <li key={row.name}>
                                <b>{row.name}</b>
                                <span>
                                    {row.wins} {row.wins === 1 ? "Sieg" : "Siege"} · {row.games}{" "}
                                    {row.games === 1 ? "Spiel" : "Spiele"}
                                </span>
                                <strong>{row.beaten}</strong>
                            </li>
                        ))}
                    </ol>
                )}
                {games.map((game, index) => (
                    <section key={index} className="evening-game">
                        <h2>{game.title}</h2>
                        <ol>
                            {ranked(game.players).map((player) => (
                                <li key={player.name}>
                                    <span>{player.name}</span>
                                    <strong>
                                        {player.value.toLocaleString("de-DE")} {game.unit}
                                    </strong>
                                </li>
                            ))}
                        </ol>
                    </section>
                ))}
            </div>
        </DuelAdminShell>
    );
}
