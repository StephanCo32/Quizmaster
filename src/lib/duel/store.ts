import "server-only";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { DuelGameRow, DuelQuestionRow } from "@/lib/supabase/database.types";
import { applyDuelAction, createDuelState, DuelRuleError, type DuelAction, type RoundQuestion } from "./game";
import type { QuestionInput } from "./questions";

function fail(message: string, cause: unknown): never {
    throw new Error(message, { cause });
}

export async function listQuestions(hostId: string) {
    const questions: DuelQuestionRow[] = [];
    // One response holds at most 1000 rows, and a mass import can exceed that.
    for (let from = 0; ; from += 1000) {
        const { data, error } = await createSupabaseAdminClient().from("duel_questions").select("*").eq("host_id", hostId).order("created_at").order("id").range(from, from + 999);
        if (error) fail("duel_unavailable", error);
        questions.push(...data);
        if (data.length < 1000) return questions;
    }
}

export async function addQuestions(hostId: string, questions: QuestionInput[]) {
    const { error } = await createSupabaseAdminClient().from("duel_questions").insert(questions.map((question) => ({ ...question, host_id: hostId })));
    if (error) fail("duel_unavailable", error);
}

export async function updateQuestion(hostId: string, questionId: string, question: QuestionInput) {
    const { error } = await createSupabaseAdminClient().from("duel_questions").update(question).eq("id", questionId).eq("host_id", hostId);
    if (error) fail("duel_unavailable", error);
}

export async function deleteQuestion(hostId: string, questionId: string) {
    const { error } = await createSupabaseAdminClient().from("duel_questions").delete().eq("id", questionId).eq("host_id", hostId);
    if (error) fail("duel_unavailable", error);
}

export async function listGames(hostId: string): Promise<DuelGameRow[]> {
    const { data, error } = await createSupabaseAdminClient().from("duel_games").select("*").eq("host_id", hostId).order("created_at", { ascending: false });
    if (error) fail("duel_unavailable", error);
    return data;
}

export async function createGame(hostId: string, title: string, names: string[], startMoney: number) {
    const state = createDuelState(names, startMoney, () => crypto.randomUUID());
    const { data, error } = await createSupabaseAdminClient().from("duel_games").insert({ host_id: hostId, title, state }).select("id").single();
    if (error) fail("duel_unavailable", error);
    return data.id;
}

export async function getGame(gameId: string, hostId?: string): Promise<DuelGameRow | null> {
    let query = createSupabaseAdminClient().from("duel_games").select("*").eq("id", gameId);
    if (hostId) query = query.eq("host_id", hostId);
    const { data, error } = await query.maybeSingle();
    if (error) fail("duel_unavailable", error);
    return data;
}

export async function deleteGame(hostId: string, gameId: string) {
    const { error } = await createSupabaseAdminClient().from("duel_games").delete().eq("id", gameId).eq("host_id", hostId);
    if (error) fail("duel_unavailable", error);
}

async function roundQuestion(hostId: string, questionId: string): Promise<RoundQuestion | undefined> {
    const { data, error } = await createSupabaseAdminClient().from("duel_questions").select("*").eq("id", questionId).eq("host_id", hostId).maybeSingle();
    if (error) fail("duel_unavailable", error);
    // Copied into the game so editing the library never changes a running round.
    return data ? { questionId: data.id, prompt: data.prompt, answer: data.answer, unit: data.unit, hints: data.hints } : undefined;
}

export async function runGameAction(hostId: string, gameId: string, expectedRevision: number, action: DuelAction): Promise<DuelGameRow | null> {
    const game = await getGame(gameId, hostId);
    if (!game) return null;
    // A second tab or a repeated click must not apply money twice.
    if (game.revision !== expectedRevision) throw new DuelRuleError("Der Spielstand hat sich geändert. Bitte noch einmal.");
    const question = action.type === "select-question" ? await roundQuestion(hostId, action.questionId) : undefined;
    const state = applyDuelAction(game.state, action, question);
    const { data, error } = await createSupabaseAdminClient().from("duel_games")
        .update({ state, revision: game.revision + 1 })
        .eq("id", gameId).eq("revision", game.revision)
        .select("*").maybeSingle();
    if (error) fail("duel_unavailable", error);
    if (!data) throw new DuelRuleError("Der Spielstand hat sich geändert. Bitte noch einmal.");
    await publishLobbyInvalidation({ gameSessionId: gameId, revision: data.revision });
    return data;
}
