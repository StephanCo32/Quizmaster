import { Trash2 } from "lucide-react";
import type { HostParty } from "./use-host-party";

export function CaptioningStep({ host }: { host: HostParty }) {
    const { completion, submissions, busy, canWrite, captionCommand, setConfirmation } = host;

    return (
        <>
            <p>
                {completion?.submission_count ?? 0} of {completion?.eligible_count ?? 0} captions submitted
            </p>
            {(completion?.missing_nicknames?.length ?? 0) > 0 && (
                <p className="missing-captions">Waiting on: {completion!.missing_nicknames!.join(", ")}</p>
            )}
            <div className="roster-list">
                {submissions.map((submission) => (
                    <div className="roster-row" key={submission.submission_id}>
                        <div>
                            <strong>{submission.nickname}</strong>
                            <span>{submission.caption}</span>
                        </div>
                        <button
                            className="icon-button"
                            type="button"
                            title={`Remove ${submission.nickname}'s caption`}
                            disabled={busy || !canWrite}
                            onClick={() =>
                                void captionCommand({
                                    action: "remove",
                                    submissionId: submission.submission_id,
                                })
                            }
                        >
                            <Trash2 aria-hidden="true" />
                        </button>
                    </div>
                ))}
            </div>
            <button
                className="broadcast-action"
                type="button"
                disabled={busy || !canWrite}
                onClick={() =>
                    setConfirmation({
                        title: "Close Captioning",
                        message:
                            submissions.length === 0
                                ? "Nobody has sent a caption yet. Closing now cancels this round."
                                : "Close Captioning even if responses are missing?",
                        confirmLabel: "Close Captioning",
                        onConfirm: () => void captionCommand({ action: "close", confirmMissing: true }),
                    })
                }
            >
                Close Captioning
            </button>
        </>
    );
}
