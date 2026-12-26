import "server-only";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { HammerGameRow, HammerItemRow } from "@/lib/supabase/database.types";
import { createHammerState, toHammerScreen, toHostView, type HammerState, type Item, type Settings } from "./game";
import { STARTER_ITEMS, type ItemInput } from "./items";

const fail = (error: unknown): never => {
    throw new Error("hammer_game_unavailable", { cause: error });
};
const games = () => createSupabaseAdminClient().from("hammer_games");
const items = () => createSupabaseAdminClient().from("hammer_items");

export async function listHammerGames(hostId: string): Promise<HammerGameRow[]> {
    const { data, error } = await games().select("*").eq("host_id", hostId).order("created_at", { ascending: false });
    if (error) fail(error);
    return data!;
}

export async function getHammerGame(gameId: string, hostId?: string): Promise<HammerGameRow | null> {
    let query = games().select("*").eq("id", gameId);
    if (hostId) query = query.eq("host_id", hostId);
    const { data, error } = await query.maybeSingle();
    if (error) fail(error);
    return data;
}

export async function createHammerGame(hostId: string, title: string, settings: Partial<Settings> = {}) {
    await ensureItems(hostId);
    const { data, error } = await games()
        .insert({ host_id: hostId, title, state: createHammerState(settings) })
        .select("id")
        .single();
    if (error) fail(error);
    return data!.id;
}

// Phones bid at the same moment, so a change is applied again on the newest state until it goes through.
export async function changeHammerGame(
    gameId: string,
    change: (state: HammerState) => HammerState,
    hostId?: string,
): Promise<HammerGameRow | null> {
    for (let attempt = 0; attempt < 30; attempt++) {
        const game = await getHammerGame(gameId, hostId);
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

export async function listItems(hostId: string): Promise<HammerItemRow[]> {
    const { data, error } = await items().select("*").eq("host_id", hostId).order("created_at").order("title");
    if (error) fail(error);
    return data!;
}

export async function addItems(hostId: string, list: ItemInput[]) {
    const { error } = await items().insert(list.map((item) => ({ ...item, host_id: hostId })));
    if (error) fail(error);
}

// Nobody should have to collect items before the first evening.
// Only counted: a page that read the empty list here would be handed the same answer again when it
// reads the items a moment later.
export async function ensureItems(hostId: string) {
    const { count, error } = await items().select("id", { count: "exact", head: true }).eq("host_id", hostId);
    if (error) fail(error);
    if (count === 0) await addItems(hostId, STARTER_ITEMS);
}

// Returns the picture it had before, so that an upload nobody points at any more can go.
export async function updateItem(hostId: string, id: string, item: ItemInput) {
    const before = await getItem(hostId, id);
    const { error } = await items().update(item).eq("id", id).eq("host_id", hostId);
    if (error) fail(error);
    return before?.picture;
}

export async function deleteItem(hostId: string, id: string) {
    const before = await getItem(hostId, id);
    const { error } = await items().delete().eq("id", id).eq("host_id", hostId);
    if (error) fail(error);
    return before?.picture;
}

export async function markPlayed(hostId: string, id: string | null, playedAt: string | null) {
    let query = items().update({ played_at: playedAt }).eq("host_id", hostId);
    if (id) query = query.eq("id", id);
    const { error } = await query;
    if (error) fail(error);
}

export async function getItem(hostId: string, id: string): Promise<Item | null> {
    const { data, error } = await items().select("*").eq("id", id).eq("host_id", hostId).maybeSingle();
    if (error) fail(error);
    if (!data) return null;
    const { title, description, picture, ratings, value, source } = data;
    return { id: data.id, title, description, picture, stars: Number(data.stars), ratings, value, source };
}

export const firstScreen = (game: HammerGameRow) => toHammerScreen(game.title, game.revision, game.state, Date.now());
export const firstHostView = (game: HammerGameRow) => toHostView(game.revision, game.state, Date.now());
