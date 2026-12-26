import type { HostAction, HostView } from "@/lib/leitung/game";

// The words of the running topic with everything the Host does to one of them.
export function WordList(props: {
    terms: NonNullable<HostView["round"]>["terms"];
    call: number;
    caller: string | undefined;
    nameOf: (id: string | null) => string | undefined;
    act: (action: HostAction) => Promise<void>;
}) {
    const { terms, call, caller, nameOf, act } = props;
    return (
        <ol className="hl-terms">
            {terms.map((term, i) => (
                <li key={i} className={term.open ? "open" : undefined}>
                    <span>{term.text}</span>
                    <span>
                        {!term.open && (
                            <button
                                className="back-link"
                                type="button"
                                aria-label={`Tipp für ${term.text}`}
                                disabled={(term.hint ?? 0) >= term.text.length - 1}
                                onClick={() => void act({ type: "hint", index: i, letters: (term.hint ?? 0) + 1 })}
                            >
                                Tipp{term.hint ? ` (${term.hint})` : ""}
                            </button>
                        )}
                        {term.open ? (
                            <>
                                <small>{nameOf(term.winnerId) ?? "aufgedeckt"}</small>
                                <button
                                    className="back-link"
                                    type="button"
                                    onClick={() => void act({ type: "cover", index: i })}
                                >
                                    Zurück
                                </button>
                            </>
                        ) : caller ? (
                            <button
                                className="broadcast-action"
                                type="button"
                                onClick={() => void act({ type: "right", index: i, call })}
                            >
                                {term.value} € an {caller}
                            </button>
                        ) : (
                            <>
                                <small>{term.value} €</small>
                                <button
                                    className="back-link"
                                    type="button"
                                    onClick={() => void act({ type: "open", index: i })}
                                >
                                    Aufdecken
                                </button>
                            </>
                        )}
                    </span>
                </li>
            ))}
        </ol>
    );
}
