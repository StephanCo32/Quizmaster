import "server-only";
import { gameStore } from "@/lib/game-store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { RankGameRow, RankListRow } from "@/lib/supabase/database.types";
import { createRangeleiState, toHostView, toRangeleiScreen, type List, type Settings } from "./game";
import type { ListInput } from "./lists";
import { STARTER_LISTS } from "./starters";

const store = gameStore("rank_games", "rangelei_game_unavailable");
const { fail } = store;
export const listRankGames = store.list;
export const getRankGame = store.get;
export const changeRankGame = store.change;
const lists = () => createSupabaseAdminClient().from("rank_lists");

export async function createRankGame(hostId: string, title: string, settings: Partial<Settings> = {}) {
    await ensureLists(hostId);
    return store.create(hostId, title, createRangeleiState(settings));
}

export async function listRankLists(hostId: string): Promise<RankListRow[]> {
    const { data, error } = await lists().select("*").eq("host_id", hostId).order("created_at").order("title");
    if (error) fail(error);
    return data!;
}

// An entry is known by its place in the list; a running round keeps its own copy.
const row = (list: ListInput) => ({
    ...list,
    entries: list.entries.map((entry, index) => ({ ...entry, id: `e${index + 1}` })),
});

export async function addRankLists(hostId: string, added: ListInput[]) {
    const { error } = await lists().insert(added.map((list) => ({ ...row(list), host_id: hostId })));
    if (error) fail(error);
}

// Nobody should have to type lists before the first evening.
// Only counted: a page that read the empty table here would be handed the same answer again when it
// reads the lists a moment later.
export async function ensureLists(hostId: string) {
    const { count, error } = await lists().select("id", { count: "exact", head: true }).eq("host_id", hostId);
    if (error) fail(error);
    if (count === 0) await addRankLists(hostId, STARTER_LISTS);
}

export async function updateRankList(hostId: string, id: string, list: ListInput) {
    const { error } = await lists().update(row(list)).eq("id", id).eq("host_id", hostId);
    if (error) fail(error);
}

export async function deleteRankList(hostId: string, id: string) {
    const { error } = await lists().delete().eq("id", id).eq("host_id", hostId);
    if (error) fail(error);
}

export async function markListPlayed(hostId: string, id: string | null, playedAt: string | null) {
    let query = lists().update({ played_at: playedAt }).eq("host_id", hostId);
    if (id) query = query.eq("id", id);
    const { error } = await query;
    if (error) fail(error);
}

export async function getRankList(hostId: string, id: string): Promise<List | null> {
    const { data, error } = await lists().select("*").eq("id", id).eq("host_id", hostId).maybeSingle();
    if (error) fail(error);
    if (!data) return null;
    const { title, top, bottom, unit, source, entries } = data;
    return { id: data.id, title, top, bottom, unit, source, entries };
}

export const firstScreen = (game: RankGameRow) => toRangeleiScreen(game.title, game.revision, game.state, Date.now());
export const firstHostView = (game: RankGameRow) => toHostView(game.revision, game.state, Date.now());
