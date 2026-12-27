import type { PublicRound } from "@/lib/rangelei/game";

export const hearts = (lives: number) => (lives > 0 ? "♥".repeat(lives) : "raus");

export function Lives({ lives }: { lives: number }) {
    return (
        <span className="rank-lives" role="img" aria-label={lives === 1 ? "1 Leben" : `${lives} Leben`}>
            {hearts(lives)}
        </span>
    );
}

export const MARKS = { "": "", asked: "gesetzt", right: "richtig", wrong: "falsch" } as const;

// The ranking, highest first. A card says in words how it stands, not by colour alone.
export function Ladder({ round, columns = 1 }: { round: PublicRound; columns?: number }) {
    return (
        <div className="rank-ladder">
            <small>▲ {round.top}</small>
            <ol
                aria-label="Rangliste"
                style={
                    columns > 1
                        ? { gridTemplateRows: `repeat(${Math.ceil(round.ranking.length / columns)}, auto)` }
                        : undefined
                }
                className={columns > 1 ? "columns" : undefined}
            >
                {round.ranking.map((card) => (
                    <li key={card.id} className={card.mark || undefined}>
                        <strong>{card.name}</strong>
                        <span>{card.value ?? (card.mark === "asked" ? "?" : "")}</span>
                        {card.mark && <span className="rank-mark">{MARKS[card.mark]}</span>}
                    </li>
                ))}
            </ol>
            <small>▼ {round.bottom}</small>
        </div>
    );
}

// What the screens say about where the round stands.
export function headline(round: PublicRound, winners: string[] | null) {
    const { turn, result } = round;
    if (round.over && winners) {
        if (!winners.length) return "Niemand hat überlebt.";
        return winners.length === 1 ? `${winners[0]} gewinnt!` : `Unentschieden: ${winners.join(" & ")}`;
    }
    if (result) {
        if (result.right) return `Richtig! ${turn.player} bleibt heil.`;
        return `${result.timeout ? "Zeit um!" : "Falsch!"} ${turn.player} verliert ein Leben.`;
    }
    if (turn.locked) return "Stimmt das?";
    return turn.entry ? `${turn.player} überlegt: ${turn.entry} …` : `${turn.player} ist dran.`;
}

export const clockText = (milliseconds: number) => {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};
