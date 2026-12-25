// Only for the Host: nothing of this reaches the screen.
export function Explanation({ explanation, source }: { explanation: string; source: string }) {
    if (!explanation && !source) return null;
    return (
        <div className="duel-explanation">
            {explanation && <p>{explanation}</p>}
            {source && (
                <p className="duel-source">
                    Quelle:{" "}
                    {/^https?:\/\//.test(source) ? (
                        <a href={source} target="_blank" rel="noreferrer">
                            {new URL(source.split(" ")[0]).hostname.replace(/^www\./, "")}
                        </a>
                    ) : (
                        source
                    )}
                </p>
            )}
        </div>
    );
}
