import type { DisplayParty } from "./use-display-party";

export function RevealStage({ display }: { display: DisplayParty }) {
    const { revealCandidates } = display;

    return (
        <section
            className="display-candidate-stage reveal-grid"
            style={{ gridTemplateColumns: revealCandidates.length > 5 ? "repeat(2, minmax(0, 1fr))" : "1fr" }}
        >
            {revealCandidates.map((candidate) => (
                <article
                    className="reveal-card"
                    key={candidate.candidate_id}
                    style={candidate.author_colors?.[0] ? { borderColor: candidate.author_colors[0] } : undefined}
                >
                    <span className="reveal-card-letter">{candidate.letter}</span>
                    <span className="reveal-card-caption">
                        <p>{candidate.caption}</p>
                    </span>
                    {(candidate.voter_nicknames?.length ?? 0) > 0 && (
                        <div className="reveal-card-voters">
                            {candidate.voter_colors!.map((color, index) => (
                                <span
                                    key={index}
                                    className="roster-color"
                                    style={{ backgroundColor: color }}
                                    aria-hidden="true"
                                    title={candidate.voter_nicknames?.[index]}
                                />
                            ))}
                        </div>
                    )}
                    {(candidate.is_official || (candidate.author_nicknames?.length ?? 0) > 0) && (
                        <strong className="reveal-card-author">
                            {candidate.is_official
                                ? (candidate.author_nicknames?.length ?? 0) > 0
                                    ? `Original · ${candidate.author_nicknames!.join(", ")}`
                                    : "Original"
                                : candidate.author_nicknames?.join(", ")}
                        </strong>
                    )}
                </article>
            ))}
        </section>
    );
}
