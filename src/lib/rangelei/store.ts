import "server-only";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { RankGameRow, RankListRow } from "@/lib/supabase/database.types";
import {
    createRangeleiState,
    toHostView,
    toRangeleiScreen,
    type List,
    type RangeleiState,
    type Settings,
} from "./game";
import type { ListInput } from "./lists";
import { STARTER_LISTS } from "./starters";

const fail = (error: unknown): never => {
    throw new Error("rangelei_game_unavailable", { cause: error });
};
const games = () => createSupabaseAdminClient().from("rank_games");
const lists = () => createSupabaseAdminClient().from("rank_lists");

export async function listRankGames(hostId: string): Promise<RankGameRow[]> {
    const { data, error } = await games().select("*").eq("host_id", hostId).order("created_at", { ascending: false });
    if (error) fail(error);
    return data!;
}

export async function getRankGame(gameId: string, hostId?: string): Promise<RankGameRow | null> {
    let query = games().select("*").eq("id", gameId);
    if (hostId) query = query.eq("host_id", hostId);
    const { data, error } = await query.maybeSingle();
    if (error) fail(error);
    return data;
}

export async function createRankGame(hostId: string, title: string, settings: Partial<Settings> = {}) {
    await ensureLists(hostId);
    const { data, error } = await games()
        .insert({ host_id: hostId, title, state: createRangeleiState(settings) })
        .select("id")
        .single();
    if (error) fail(error);
    return data!.id;
}

// Phones tap at the same moment, so a change is applied again on the newest state until it goes through.
export async function changeRankGame(
    gameId: string,
    change: (state: RangeleiState) => RangeleiState,
    hostId?: string,
): Promise<RankGameRow | null> {
    for (let attempt = 0; attempt < 30; attempt++) {
        const game = await getRankGame(gameId, hostId);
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
