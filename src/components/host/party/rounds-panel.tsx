import { ArrowDown, ArrowUp, Copy, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import Image from "next/image";
import type { HostParty } from "./use-host-party";

export function RoundsPanel({ host }: { host: HostParty }) {
    const {
        party,
        rounds,
        availableTemplates,
        currentRoundIndex,
        nextRoundIndex,
        busy,
        canWrite,
        roundCommand,
        addRandomRounds,
        setEditingRound,
    } = host;

    return (
        <div className="broadcast-panel setup-panel">
            <div className="panel-heading">
                <SlidersHorizontal aria-hidden="true" />
                <div>
                    <span>Picture-caption rounds</span>
                    <h2>{rounds.filter((round) => round.state === "pending").length} Pending</h2>
                </div>
            </div>
            <div className="round-template-workspace">
                <section>
                    <div className="round-pane-heading">
                        <span>Selected rounds</span>
                        <strong>{rounds.length}</strong>
                    </div>
                    <div className="round-selection-list">
                        {rounds.length === 0 ? (
                            <p className="round-pane-empty">Choose templates from the catalog.</p>
                        ) : (
                            rounds.map((round, index) => (
                                <article className="round-selection-item" key={round.round_id}>
                                    {round.template_id && (
                                        <Image
                                            className="template-thumbnail"
                                            src={`/api/pictures/${round.template_id}`}
                                            alt=""
                                            width={88}
                                            height={64}
                                            unoptimized
                                        />
                                    )}
                                    <div>
                                        <div className="round-name">
                                            <strong>{round.name ?? "Started round"}</strong>
                                            {index === currentRoundIndex && (
                                                <span className="round-state-badge round-state-current">Current</span>
                                            )}
                                            {index === nextRoundIndex && (
                                                <span className="round-state-badge">Next</span>
                                            )}
                                        </div>
                                        <span>
                                            {round.official_caption ?? "No official caption"} ·{" "}
                                            {round.captioning_seconds}s caption / {round.voting_seconds}s vote
                                        </span>
                                    </div>
                                    {round.state === "pending" && (
                                        <div className="round-item-actions">
                                            <button
                                                className="icon-button"
                                                type="button"
                                                disabled={busy || !canWrite}
                                                title="Edit round settings"
                                                onClick={() => setEditingRound(round)}
                                            >
                                                <Pencil aria-hidden="true" />
                                            </button>
                                            <button
                                                className="icon-button"
                                                type="button"
                                                disabled={busy || !canWrite || index === 0}
                                                title="Move round up"
                                                onClick={() =>
                                                    void roundCommand({
                                                        action: "reorder",
                                                        roundId: round.round_id,
                                                        position: index - 1,
                                                    })
                                                }
                                            >
                                                <ArrowUp aria-hidden="true" />
                                            </button>
                                            <button
                                                className="icon-button"
                                                type="button"
                                                disabled={busy || !canWrite || index === rounds.length - 1}
                                                title="Move round down"
                                                onClick={() =>
                                                    void roundCommand({
                                                        action: "reorder",
                                                        roundId: round.round_id,
                                                        position: index + 1,
                                                    })
                                                }
                                            >
                                                <ArrowDown aria-hidden="true" />
                                            </button>
                                            <button
                                                className="icon-button"
                                                type="button"
                                                disabled={busy || !canWrite}
                                                title="Duplicate round"
                                                onClick={() =>
                                                    void roundCommand({
                                                        action: "duplicate",
                                                        roundId: round.round_id,
                                                    })
                                                }
                                            >
                                                <Copy aria-hidden="true" />
                                            </button>
                                            <button
                                                className="icon-button"
                                                type="button"
                                                disabled={busy || !canWrite}
                                                title="Delete round"
                                                onClick={() =>
                                                    void roundCommand({
                                                        action: "delete",
                                                        roundId: round.round_id,
                                                    })
                                                }
                                            >
                                                <Trash2 aria-hidden="true" />
                                            </button>
                                        </div>
                                    )}
                                </article>
                            ))
                        )}
                    </div>
                </section>
                {(party.game_session_state === "setup" ||
                    party.game_session_state === "lobby" ||
                    (party.game_session_state === "live" && !rounds.some((round) => round.state === "active"))) && (
                    <section>
                        <div className="round-pane-heading">
                            <span>Template catalog</span>
                            <strong>{availableTemplates.length}</strong>
                        </div>
                        {availableTemplates.filter((template) => template.official_caption).length > 1 && (
                            <button
                                className="back-link"
                                type="button"
                                disabled={busy || !canWrite}
                                onClick={() =>
                                    void addRandomRounds(
                                        availableTemplates
                                            .filter((template) => template.official_caption)
                                            .map((template) => template.template_id),
                                    )
                                }
                            >
                                Add{" "}
                                {Math.min(3, availableTemplates.filter((template) => template.official_caption).length)}{" "}
                                random rounds
                            </button>
                        )}
                        <div className="round-catalog-list">
                            {availableTemplates.map((template) => (
                                <article className="round-catalog-item" key={template.template_id}>
                                    <Image
                                        className="template-thumbnail"
                                        src={`/api/pictures/${template.template_id}`}
                                        alt={`Preview of ${template.name}`}
                                        width={88}
                                        height={64}
                                        unoptimized
                                    />
                                    <div>
                                        <strong>{template.name}</strong>
                                        <span>
                                            {template.official_caption ? (
                                                template.official_caption
                                            ) : (
                                                <span className="status-notice status-error">
                                                    Missing official caption
                                                </span>
                                            )}
                                        </span>
                                    </div>
                                    <button
                                        className="icon-button"
                                        disabled={busy || !canWrite || !template.official_caption}
                                        type="button"
                                        title={
                                            template.official_caption
                                                ? `Add ${template.name}`
                                                : `${template.name} needs an official caption before it can be added`
                                        }
                                        aria-label={`Add ${template.name}`}
                                        onClick={() =>
                                            void roundCommand({
                                                action: "add",
                                                templateId: template.template_id,
                                            })
                                        }
                                    >
                                        <Plus aria-hidden="true" />
                                    </button>
                                </article>
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </div>
    );
}
