import type { HostPartySnapshot } from "@/lib/supabase/database.types";

export type HostView = Pick<HostPartySnapshot, "party" | "rounds">;

// What a Host decides on when pressing a button. Players joining, getting ready, writing or voting
// move the revision but leave this as it was.
export function hostSituation({ party, rounds }: HostView) {
    return JSON.stringify([
        party.game_session_id,
        party.game_session_state,
        rounds.map((round) => [
            round.round_id,
            round.state,
            round.phase,
            round.current_turn_nickname,
            round.paused_remaining_seconds !== null,
            round.turn_paused_remaining_seconds !== null,
        ]),
    ]);
}

// The server refuses a command made against an older revision. Such a command changed nothing,
// so it is sent again as long as what the Host was looking at still holds.
export async function sendHostCommand(
    attempt: (revision: number) => Promise<Response>,
    revision: number,
    reload: () => Promise<HostView>,
    stillApplies: (view: HostView) => boolean,
) {
    let response = await attempt(revision);
    for (let retry = 0; retry < 3 && response.status === 409; retry++) {
        const view = await reload().catch(() => null);
        // An unchanged revision means the server refused for another reason.
        if (!view || view.party.revision === revision || !stillApplies(view)) break;
        revision = view.party.revision;
        response = await attempt(revision);
    }
    return response;
}
