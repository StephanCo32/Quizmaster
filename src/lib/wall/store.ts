import "server-only";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { WallGameRow } from "@/lib/supabase/database.types";
import {
    applyPlayerAction,
    createWallState,
    settle,
    startGame,
    toWallView,
    type Settings,
    type WallState,
} from "./game";

const fail = (error: unknown): never => {
    throw new Error("wall_game_unavailable", { cause: error });
};
const games = () => createSupabaseAdminClient().from("wall_games");

export async function listWallGames(hostId: string): Promise<WallGameRow[]> {
    const { data, error } = await games().select("*").eq("host_id", hostId).order("created_at", { ascending: false });
    if (error) fail(error);
    return data!;
}

export async function getWallGame(gameId: string, hostId?: string): Promise<WallGameRow | null> {
    let query = games().select("*").eq("id", gameId);
    if (hostId) query = query.eq("host_id", hostId);
    const { data, error } = await query.maybeSingle();
    if (error) fail(error);
    return data;
}

// Everybody from the Lobby is seated and the first game starts at once: the Host has nothing left to do.
export async function createWallGame(
    hostId: string,
    title: string,
    seats: { token: string; name: string }[],
    settings: Partial<Settings> = {},
) {
    const now = Date.now();
    const seated = seats.reduce(
        (state, { token, name }) =>
            applyPlayerAction(state, token, { type: "join", name }, now, () => crypto.randomUUID()),
        createWallState(settings),
    );
    const { data, error } = await games()
        .insert({ host_id: hostId, title, state: startGame(seated, now) })
        .select("id")
        .single();
    if (error) fail(error);
    return data!.id;
}

// Phones tap at the same moment, so a change is applied again on the newest state until it goes through.
export async function changeWallGame(
    gameId: string,
    change: (state: WallState) => WallState,
    hostId?: string,
): Promise<WallGameRow | null> {
    for (let attempt = 0; attempt < 30; attempt++) {
        const game = await getWallGame(gameId, hostId);
        if (!game) return null;
        const state = change(game.state);
        if (state === game.state) return game;
        const { data, error } = await games()
            .update({ state, revision: game.revision + 1 })
            .eq("id", gameId)
            .eq("revision", game.revision)
            .select("*")
            .maybeSingle();
        if (error) fail(error);
        if (data) {
            await publishLobbyInvalidation({ gameSessionId: gameId, revision: data.revision, affectsPlayers: true });
            return data;
        }
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 40));
    }
    return fail("busy");
}

// A timeout picks by chance, so whoever notices it first stores it, and everybody sees the same.
export const getSettledWallGame = (gameId: string, hostId?: string) =>
    changeWallGame(gameId, (state) => settle(state, Date.now()), hostId);

export const firstWallView = (game: WallGameRow) => toWallView(game.revision, game.state, Date.now());
