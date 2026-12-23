import "server-only";
import type { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { publishLobbyInvalidation } from "./lobby-invalidation";

// Only the request that actually advances the round receives a revision, so each expiry is announced once.
export async function resolvePictureCaptionDeadline(client: ReturnType<typeof createSupabaseAdminClient>, gameSessionId: string) {
    const { data: revision, error } = await client.rpc("resolve_picture_caption_deadline", { p_game_session_id: gameSessionId });
    if (error) return { error };
    if (revision !== null) await publishLobbyInvalidation({ gameSessionId, revision });
    return { error: null };
}
