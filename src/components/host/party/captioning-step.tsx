import { Trash2 } from "lucide-react";
import type { HostParty } from "./use-host-party";

export function CaptioningStep({ host }: { host: HostParty }) {
    const { completion, submissions, busy, canWrite, captionCommand, setConfirmation } = host;

    return (
        <>
            <p>
                {completion?.submission_count ?? 0} von {completion?.eligible_count ?? 0} Bildunterschriften sind da
            </p>
            {(completion?.missing_nicknames?.length ?? 0) > 0 && (
                <p className="missing-captions">Es fehlen: {completion!.missing_nicknames!.join(", ")}</p>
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
                            title={`Bildunterschrift von ${submission.nickname} entfernen`}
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
                        title: "Schreiben beenden?",
                        message:
                            submissions.length === 0
                                ? "Noch hat niemand etwas geschickt. Wenn du jetzt beendest, fällt die Runde aus."
                                : "Beenden, obwohl noch Bildunterschriften fehlen?",
                        confirmLabel: "Schreiben beenden",
                        cancelLabel: "Abbrechen",
                        onConfirm: () => void captionCommand({ action: "close", confirmMissing: true }),
                    })
                }
            >
                Schreiben beenden
            </button>
        </>
    );
}
