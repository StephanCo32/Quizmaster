import "server-only";
import { gameStore } from "@/lib/game-store";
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
} from "./game";

const store = gameStore("wall_games", "wall_game_unavailable");
const { fail } = store;
export const listWallGames = store.list;
export const getWallGame = store.get;
export const changeWallGame = store.change;
const games = () => createSupabaseAdminClient().from("wall_games");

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
    return store.create(hostId, title, startGame(seated, now));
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

// A timeout picks by chance, so whoever notices it first stores it, and everybody sees the same.
export const getSettledWallGame = (gameId: string, hostId?: string) =>
    changeWallGame(gameId, (state) => settle(state, Date.now()), hostId);

export const firstWallView = (game: WallGameRow) => toWallView(game.revision, game.state, Date.now());
