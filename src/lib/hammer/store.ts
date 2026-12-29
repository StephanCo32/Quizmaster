import "server-only";
import { gameStore } from "@/lib/game-store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { HammerGameRow, HammerItemRow } from "@/lib/supabase/database.types";
import { createHammerState, toHammerScreen, toHostView, type Item, type Settings } from "./game";
import { STARTER_ITEMS, type ItemInput } from "./items";

const store = gameStore("hammer_games", "hammer_game_unavailable");
const { fail } = store;
export const listHammerGames = store.list;
export const getHammerGame = store.get;
export const changeHammerGame = store.change;
const items = () => createSupabaseAdminClient().from("hammer_items");

export async function createHammerGame(hostId: string, title: string, settings: Partial<Settings> = {}) {
    await ensureItems(hostId);
    return store.create(hostId, title, createHammerState(settings));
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
