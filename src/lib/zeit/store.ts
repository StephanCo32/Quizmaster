import "server-only";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { TimeGameRow } from "@/lib/supabase/database.types";
import { createTimeState, toHostView, toTimeScreen, type TimeState } from "./game";

const fail = (error: unknown): never => {
    throw new Error("time_game_unavailable", { cause: error });
};

export async function listTimeGames(hostId: string): Promise<TimeGameRow[]> {
    const { data, error } = await createSupabaseAdminClient()
        .from("time_games")
        .select("*")
        .eq("host_id", hostId)
        .order("created_at", { ascending: false });
    if (error) fail(error);
    return data!;
}

export async function createTimeGame(hostId: string, title: string, rounds: number, minutes: number) {
    const { data, error } = await createSupabaseAdminClient()
        .from("time_games")
        .insert({ host_id: hostId, title, state: createTimeState(rounds, minutes) })
        .select("id")
        .single();
    if (error) fail(error);
    return data!.id;
}

export async function getTimeGame(gameId: string, hostId?: string): Promise<TimeGameRow | null> {
    let query = createSupabaseAdminClient().from("time_games").select("*").eq("id", gameId);
    if (hostId) query = query.eq("host_id", hostId);
    const { data, error } = await query.maybeSingle();
    if (error) fail(error);
    return data;
}

export async function deleteTimeGame(hostId: string, gameId: string) {
    const { error } = await createSupabaseAdminClient()
        .from("time_games")
        .delete()
        .eq("id", gameId)
        .eq("host_id", hostId);
    if (error) fail(error);
}

// Phones only reload for what they show; who holds is nobody else's business.
const forPlayers = (state: TimeState) =>
    JSON.stringify([
        state.current?.startsAt,
        state.history.length,
        state.players,
        state.voided,
        state.finished,
        // A phone whose pool ran out has to hear that its buzzer let go.
        state.players.filter((player) => state.current?.times[player.id] === player.remainingMs).map((p) => p.id),
    ]);

// All buzzers act at once, so a change is applied again on the newest state until it goes through.
export async function changeTimeGame(
    gameId: string,
    change: (state: TimeState) => TimeState,
    hostId?: string,
): Promise<TimeGameRow | null> {
    for (let attempt = 0; attempt < 30; attempt++) {
        const game = await getTimeGame(gameId, hostId);
        if (!game) return null;
        const state = change(game.state);
        if (state === game.state) return game;
        const { data, error } = await createSupabaseAdminClient()
            .from("time_games")
            .update({ state, revision: game.revision + 1 })
            .eq("id", gameId)
            .eq("revision", game.revision)
            .select("*")
            .maybeSingle();
        if (error) fail(error);
        if (data) {
            await publishLobbyInvalidation({
                gameSessionId: gameId,
                revision: data.revision,
                affectsPlayers: forPlayers(state) !== forPlayers(game.state),
            });
            return data;
        }
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 40));
    }
    return fail("busy");
}

// What a page starts with, stamped with the server's time.
export const firstScreen = (game: TimeGameRow) => toTimeScreen(game.title, game.revision, game.state, Date.now());
export const firstHostView = (game: TimeGameRow) => toHostView(game.revision, game.state, Date.now());
