import type { PlayerLobbyState } from "./use-player-lobby";

export function CaptionForm({ lobby }: { lobby: PlayerLobbyState }) {
    const { activeRound, caption, setCaption, savedCaption, busy, canWrite, submitCaption } = lobby;
    if (!activeRound) return null;

    return (
        <form className="broadcast-panel nickname-form caption-form" onSubmit={submitCaption}>
            <label>
                Caption
                <textarea
                    required
                    maxLength={activeRound.caption_grapheme_limit}
                    rows={3}
                    value={caption}
                    onChange={(event) => setCaption(event.target.value)}
                />
            </label>
            <span className="caption-meta">
                {caption.length} / {activeRound.caption_grapheme_limit}
                {savedCaption !== null && (savedCaption === caption.trim() ? " · Saved ✓" : " · Not saved yet")}
            </span>
            <button
                className="broadcast-action"
                type="submit"
                disabled={
                    busy || !canWrite || activeRound.captioning_deadline === null || savedCaption === caption.trim()
                }
            >
                {savedCaption !== null ? "Update caption" : "Submit caption"}
            </button>
        </form>
    );
}
