type RosterHead = { game_session_id: string; session_revision: number } | undefined;

// Revisions count per Game session, so a successor session starts again at zero.
export function isStaleRoster(current: RosterHead[], next: RosterHead[]) {
    const [shown, incoming] = [current[0], next[0]];
    if (!shown) return false;
    if (!incoming) return true;
    return incoming.game_session_id === shown.game_session_id && incoming.session_revision < shown.session_revision;
}
