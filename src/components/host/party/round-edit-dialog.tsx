import { DialogFrame } from "@/components/ui/dialog-frame";
import type { HostParty } from "./use-host-party";

export function RoundEditDialog({ host }: { host: HostParty }) {
    const { editingRound, setEditingRound, saveRoundEdit } = host;

    if (!editingRound) return null;

    return (
        <DialogFrame title={`Edit ${editingRound.name ?? "round"}`} onClose={() => setEditingRound(null)}>
            <form className="round-edit-form" onSubmit={saveRoundEdit}>
                <label>
                    Captioning seconds
                    <input
                        name="captioningSeconds"
                        type="number"
                        min="5"
                        max="600"
                        required
                        defaultValue={editingRound.captioning_seconds}
                    />
                </label>
                <label>
                    Voting seconds
                    <input
                        name="votingSeconds"
                        type="number"
                        min="5"
                        max="600"
                        required
                        defaultValue={editingRound.voting_seconds}
                    />
                </label>
                <label>
                    Caption limit
                    <input
                        name="captionGraphemeLimit"
                        type="number"
                        min="1"
                        max="75"
                        required
                        defaultValue={editingRound.caption_grapheme_limit}
                    />
                </label>
                <div className="dialog-actions">
                    <button className="back-link" type="button" onClick={() => setEditingRound(null)}>
                        Cancel
                    </button>
                    <button className="broadcast-action" type="submit">
                        Save changes
                    </button>
                </div>
            </form>
        </DialogFrame>
    );
}
