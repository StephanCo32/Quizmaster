import type { ReactNode } from "react";
import { Confetti } from "@/components/ui/confetti";
import type { DisplayParty } from "./use-display-party";

export function FinishedScreen({ display, header }: { display: DisplayParty; header: ReactNode }) {
    const { ranking, topScore, bestCaptions } = display;
    const scoreboard = (
        <ol className="display-ranking">
            {ranking.map((member) => (
                <li
                    className={topScore > 0 && member.score === topScore ? "display-ranking-leader" : undefined}
                    key={member.member_id}
                >
                    <span className="roster-color" style={{ backgroundColor: member.color }} aria-hidden="true" />
                    <strong>{member.nickname}</strong>
                    <b>{member.score}</b>
                </li>
            ))}
        </ol>
    );
    const winners = ranking
        .filter((member) => member.score === topScore && topScore > 0)
        .map((member) => member.nickname);

    return (
        <main className="display-overview display-lobby-mode display-finished">
            {header}
            {winners.length > 0 && <Confetti />}
            <section className="display-game-heading">
                <div>
                    <span className="broadcast-kicker">Spiel beendet</span>
                    <h1>
                        {winners.length > 0
                            ? `${winners.join(" & ")} ${winners.length > 1 ? "gewinnen" : "gewinnt"}!`
                            : "Das war’s."}
                    </h1>
                </div>
            </section>
            {scoreboard}
            {bestCaptions.length > 0 && (
                <section className="display-best">
                    <h2>Die besten Bildunterschriften des Abends</h2>
                    <ul>
                        {bestCaptions.map((best, index) => (
                            <li key={index}>
                                <p>{best.caption}</p>
                                <span>
                                    {best.author_nicknames.join(", ")} · {best.points}{" "}
                                    {best.points === 1 ? "Stimme" : "Stimmen"}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            )}
        </main>
    );
}
