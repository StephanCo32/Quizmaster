import { candidateGridStyle } from "./candidate-grid";
import type { DisplayParty } from "./use-display-party";

export function VotingStage({ display }: { display: DisplayParty }) {
    const { candidates } = display;

    return (
        <section className="display-candidate-stage" style={candidateGridStyle(candidates.length)}>
            {candidates.map((candidate) => (
                <article className="display-candidate" key={candidate.candidate_id}>
                    <span>{candidate.letter}</span>
                    <p>{candidate.caption}</p>
                    <div className="display-candidate-votes">
                        {(candidate.voter_colors ?? []).map((color, index) => (
                            <span
                                key={index}
                                className="roster-color"
                                style={{ backgroundColor: color }}
                                aria-hidden="true"
                            />
                        ))}
                    </div>
                </article>
            ))}
        </section>
    );
}
