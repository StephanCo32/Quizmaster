import "server-only";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CallGameRow, HammerGameRow, RankGameRow, TimeGameRow, WallGameRow } from "@/lib/supabase/database.types";

// The games that keep one JSON document per game, and the row each of them reads back.
type Rows = {
    time_games: TimeGameRow;
    call_games: CallGameRow;
    hammer_games: HammerGameRow;
    rank_games: RankGameRow;
    wall_games: WallGameRow;
};

// How every such game is listed, read, created and changed.
export function gameStore<T extends keyof Rows>(
    table: T,
    unavailable: string,
    // Whether phones have to reload for a change, or only the Host's screen and the TV.
    affectsPlayers: (before: Rows[T]["state"], after: Rows[T]["state"]) => boolean = () => true,
) {
    type Row = Rows[T];
    type State = Row["state"];

    const fail = (error: unknown): never => {
        throw new Error(unavailable, { cause: error });
    };
    // The five tables have the same columns here, so one of them stands for all in the types.
    const rows = () => createSupabaseAdminClient().from(table as "time_games");

    async function list(hostId: string) {
        const { data, error } = await rows()
            .select("*")
            .eq("host_id", hostId)
            .order("created_at", { ascending: false });
        if (error) fail(error);
        return data as unknown as Row[];
    }

    async function get(gameId: string, hostId?: string) {
        let query = rows().select("*").eq("id", gameId);
        if (hostId) query = query.eq("host_id", hostId);
        const { data, error } = await query.maybeSingle();
        if (error) fail(error);
        return data as unknown as Row | null;
    }

    async function create(hostId: string, title: string, state: State) {
        const { data, error } = await rows()
            .insert({ host_id: hostId, title, state: state as never })
            .select("id")
            .single();
        if (error) fail(error);
        return data!.id;
    }

    async function remove(hostId: string, gameId: string) {
        const { error } = await rows().delete().eq("id", gameId).eq("host_id", hostId);
        if (error) fail(error);
    }

    // Phones act at the same moment, so a change is applied again on the newest state until it goes through.
    async function change(gameId: string, apply: (state: State) => State, hostId?: string): Promise<Row | null> {
        for (let attempt = 0; attempt < 30; attempt++) {
            const game = await get(gameId, hostId);
            if (!game) return null;
            const state = apply(game.state);
            if (state === game.state) return game;
            const { data, error } = await rows()
                .update({ state: state as never, revision: game.revision + 1 })
                .eq("id", gameId)
                .eq("revision", game.revision)
                .select("*")
                .maybeSingle();
            if (error) fail(error);
            if (data) {
                await publishLobbyInvalidation({
                    gameSessionId: gameId,
                    revision: data.revision,
                    affectsPlayers: affectsPlayers(game.state, state),
                });
                return data as unknown as Row;
            }
            await new Promise((resolve) => setTimeout(resolve, Math.random() * 40));
        }
        return fail("busy");
    }

    return { list, get, create, remove, change, fail };
}
