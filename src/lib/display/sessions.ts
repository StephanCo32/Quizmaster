import "server-only";
import { cookies } from "next/headers";
import { announceAdvancedRound } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DisplayPartySnapshot } from "@/lib/supabase/database.types";

export const displaySessionCookieName = "quizmaster_display_session";

export async function getDisplaySessionId() {
    return (await cookies()).get(displaySessionCookieName)?.value ?? null;
}

export async function authorizeDisplaySession(command: {
    hostId: string;
    partyId: string;
    commandId: string;
    displaySessionId: string;
}) {
    const { data, error } = await createSupabaseAdminClient().rpc("authorize_display_session", {
        p_host_id: command.hostId,
        p_party_id: command.partyId,
        p_command_id: command.commandId,
        p_display_session_id: command.displaySessionId,
    });
    if (error) throw new Error("display_authorization_failed", { cause: error });
    const result = data.at(0);
    if (!result) throw new Error("display_authorization_failed");
    return result;
}

export async function revokeDisplaySession(hostId: string, partyId: string) {
    const { error } = await createSupabaseAdminClient().rpc("revoke_display_session", {
        p_host_id: hostId,
        p_party_id: partyId,
    });
    if (error) throw new Error("display_revocation_failed", { cause: error });
}

export async function getDisplayPartySnapshot(
    displaySessionId: string,
    partyCode: string,
): Promise<DisplayPartySnapshot | null> {
    const { data, error } = await createSupabaseAdminClient().rpc("display_party_snapshot", {
        p_display_session_id: displaySessionId,
        p_party_code: partyCode,
    });
    if (error) throw new Error("display_projection_unavailable", { cause: error });
    if (!data) return null;
    const snapshot = await announceAdvancedRound(data);
    if (snapshot.party?.game_session_state !== "finished") return snapshot;
    // Decoration only: the closing screen works without it.
    const best = await createSupabaseAdminClient().rpc("session_best_captions", {
        p_game_session_id: snapshot.party.game_session_id,
    });
    return { ...snapshot, bestCaptions: best.data ?? [] };
}
