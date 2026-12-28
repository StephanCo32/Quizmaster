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
    WallRuleError,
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

// No letters or digits that look alike, because the code is read off another screen.
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const DAY = 24 * 60 * 60 * 1000;

// A round without a Host: it waits until whoever opened it starts it.
export async function createOpenWallGame(seat: { token: string; name: string }, settings: Partial<Settings> = {}) {
    // Old rounds belong to nobody, so opening a new one clears them away.
    const old = await games()
        .delete()
        .is("host_id", null)
        .lt("created_at", new Date(Date.now() - 2 * DAY).toISOString());
    if (old.error) fail(old.error);
    // Anybody can open one without signing in, so there is a ceiling.
    const count = await games().select("id", { count: "exact", head: true }).is("host_id", null);
    if (count.error) fail(count.error);
    if ((count.count ?? 0) >= 500) throw new WallRuleError("Gerade sind zu viele Runden offen.");

    const state = applyPlayerAction(
        { ...createWallState(settings), open: true },
        seat.token,
        { type: "join", name: seat.name },
        Date.now(),
        () => crypto.randomUUID(),
    );
    for (let attempt = 0; attempt < 5; attempt++) {
        const code = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => LETTERS[n % LETTERS.length]).join("");
        const { error } = await games().insert({ host_id: null, title: "Wall Go", state, code });
        if (!error) return code;
        // Somebody has that code already.
        if (error.code !== "23505") fail(error);
    }
    return fail("no_code");
}

export async function findOpenWallGame(code: string): Promise<string | null> {
    const { data, error } = await games().select("id, state").eq("code", code.toUpperCase()).maybeSingle();
    if (error) fail(error);
    return data && !data.state.closed ? data.id : null;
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
