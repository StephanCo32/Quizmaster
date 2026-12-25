import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { lobbyChannel, lobbyInvalidationEvent, type LobbyInvalidation } from "./lobby-events";

export async function publishLobbyInvalidation(invalidation: LobbyInvalidation) {
    const supabase = createSupabaseAdminClient();
    const channel = supabase.channel(lobbyChannel(invalidation.gameSessionId));

    try {
        await channel.httpSend(lobbyInvalidationEvent, invalidation);
        return true;
    } catch (error) {
        console.error("Lobby invalidation publication failed", { cause: error });
        return false;
    } finally {
        await supabase.removeChannel(channel).catch(() => undefined);
    }
}

// A snapshot read reports the round it advanced, exactly once per expiry, so other screens can follow.
export async function announceAdvancedRound<T extends { advanced: LobbyInvalidation | null }>({
    advanced,
    ...snapshot
}: T) {
    if (advanced) await publishLobbyInvalidation(advanced);
    return snapshot;
}
