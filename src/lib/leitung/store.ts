import "server-only";
import { gameStore } from "@/lib/game-store";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CallGameRow, CallTopicRow } from "@/lib/supabase/database.types";
import { createCallState, settle, toCallScreen, toHostView, type Topic } from "./game";
import { STARTER_TOPICS, type TopicInput } from "./topics";

const store = gameStore("call_games", "call_game_unavailable");
const { fail } = store;
export const listCallGames = store.list;
export const getCallGame = store.get;
export const changeCallGame = store.change;
const topics = () => createSupabaseAdminClient().from("call_topics");

// Who got through is stored the first time somebody reads it. Otherwise a call from within the window
// that is saved late would draw again, after a phone was already told that it is through.
export async function getDecidedCallGame(gameId: string, hostId?: string) {
    const game = await getCallGame(gameId, hostId);
    if (!game || settle(game.state, Date.now()) === game.state) return game;
    return changeCallGame(gameId, (state) => settle(state, Date.now()), hostId);
}

export async function createCallGame(hostId: string, title: string) {
    await ensureTopics(hostId);
    return store.create(hostId, title, createCallState());
}

export async function listTopics(hostId: string): Promise<CallTopicRow[]> {
    const { data, error } = await topics().select("*").eq("host_id", hostId).order("created_at").order("title");
    if (error) fail(error);
    return data!;
}

export async function addTopics(hostId: string, list: TopicInput[]) {
    const { error } = await topics().insert(list.map((topic) => ({ ...topic, host_id: hostId })));
    if (error) fail(error);
}

// Nobody should have to type topics before the first evening.
export async function ensureTopics(hostId: string) {
    if ((await listTopics(hostId)).length === 0) await addTopics(hostId, STARTER_TOPICS);
}

export async function updateTopic(hostId: string, id: string, topic: TopicInput) {
    const { error } = await topics().update(topic).eq("id", id).eq("host_id", hostId);
    if (error) fail(error);
}

export async function deleteTopic(hostId: string, id: string) {
    const { error } = await topics().delete().eq("id", id).eq("host_id", hostId);
    if (error) fail(error);
}

export async function markPlayed(hostId: string, id: string | null, playedAt: string | null) {
    let query = topics().update({ played_at: playedAt }).eq("host_id", hostId);
    if (id) query = query.eq("id", id);
    const { error } = await query;
    if (error) fail(error);
}

// The chosen topic, or any that may come up.
export async function pickTopic(
    hostId: string,
    repeat: boolean,
    id?: string,
): Promise<(Topic & { id: string }) | null> {
    const all = await listTopics(hostId);
    if (id) return all.find((topic) => topic.id === id) ?? null;
    const open = repeat ? all : all.filter((topic) => !topic.played_at);
    return open[Math.floor(Math.random() * open.length)] ?? null;
}

export const firstScreen = (game: CallGameRow) => toCallScreen(game.title, game.revision, game.state, Date.now());
export const firstHostView = (game: CallGameRow) => toHostView(game.revision, game.state, Date.now());
