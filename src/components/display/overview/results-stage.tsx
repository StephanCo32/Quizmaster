import { candidateGridStyle } from "./candidate-grid";
import type { DisplayParty } from "./use-display-party";

export function ResultsStage({ display }: { display: DisplayParty }) {
    const { results } = display;

    return (
        <section className="display-candidate-stage" style={candidateGridStyle(results.length)}>
            {results.map((result) => (
                <article
                    className="display-candidate display-result"
                    key={`${result.caption}-${result.author_nicknames?.join(",") ?? "official"}`}
                >
                    {(result.author_colors?.length ?? 0) > 0 && (
                        <div className="reveal-card-voters">
                            {result.author_colors!.map((color, index) => (
                                <span
                                    key={index}
                                    className="roster-color"
                                    style={{ backgroundColor: color }}
                                    aria-hidden="true"
                                />
                            ))}
                        </div>
                    )}
                    <div>
                        <strong>
                            {result.is_official
                                ? (result.author_nicknames?.length ?? 0) > 0
                                    ? `Original · ${result.author_nicknames!.join(", ")}`
                                    : "Original"
                                : result.author_nicknames?.join(", ")}
                        </strong>
                        <p>{result.caption}</p>
                    </div>
                    <b>{result.points}</b>
                </article>
            ))}
        </section>
    );
}
