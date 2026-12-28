import "server-only";
import { createHash } from "node:crypto";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { GameKind, PartyGame } from "./types";

const fail = (error: unknown): never => {
    throw new Error("party_game_unavailable", { cause: error });
};

export const partyChannel = (partyId: string) => `party-${partyId}`;

// A phone's key for its Zeitauktion seat, the same every time, without handing out the identity itself.
export function seatToken(playerId: string) {
    const hex = createHash("sha256").update(`seat:${playerId}`).digest("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export async function getPartyGame(partyId: string): Promise<PartyGame> {
    const { data, error } = await createSupabaseAdminClient()
        .from("party_games")
        .select("*")
        .eq("party_id", partyId)
        .maybeSingle();
    if (error) fail(error);
    return {
        kind: data?.kind ?? null,
        revision: data?.revision ?? 0,
        duelGameId: data?.duel_game_id ?? null,
        timeGameId: data?.time_game_id ?? null,
        callGameId: data?.call_game_id ?? null,
        hammerGameId: data?.hammer_game_id ?? null,
        rankGameId: data?.rank_game_id ?? null,
        wallGameId: data?.wall_game_id ?? null,
        ceremony: data?.ceremony ?? false,
    };
}

export async function partyKinds(partyIds: string[]): Promise<Record<string, GameKind | null>> {
    if (partyIds.length === 0) return {};
    const { data, error } = await createSupabaseAdminClient()
        .from("party_games")
        .select("party_id, kind")
        .in("party_id", partyIds);
    if (error) fail(error);
    return Object.fromEntries(data!.map((row) => [row.party_id, row.kind]));
}

export async function getPartyByCode(code: string) {
    const { data, error } = await createSupabaseAdminClient()
        .from("parties")
        .select("id")
        .eq("code", code.toUpperCase())
        .maybeSingle();
    if (error) fail(error);
    return data?.id ?? null;
}

export async function partyHost(partyId: string) {
    const { data, error } = await createSupabaseAdminClient()
        .from("parties")
        .select("host_id")
        .eq("id", partyId)
        .maybeSingle();
    if (error) fail(error);
    return data?.host_id ?? null;
}

export async function ownsParty(hostId: string, partyId: string) {
    const { data, error } = await createSupabaseAdminClient()
        .from("parties")
        .select("id")
        .eq("id", partyId)
        .eq("host_id", hostId)
        .maybeSingle();
    if (error) fail(error);
    return Boolean(data);
}

// The Players in the Lobby, in the order they came.
export async function partyPlayers(partyId: string) {
    const { data, error } = await createSupabaseAdminClient()
        .from("party_members")
        .select("player_id, nickname")
        .eq("party_id", partyId)
        .eq("access_status", "joined")
        .order("created_at");
    if (error) fail(error);
    return data!.map((row) => ({ playerId: row.player_id, name: row.nickname }));
}

export async function partyPlayer(partyId: string, playerId: string) {
    return (await partyPlayers(partyId)).find((player) => player.playerId === playerId) ?? null;
}

export async function choosePartyGame(
    partyId: string,
    kind: GameKind | null,
    ids: {
        duelGameId?: string;
        timeGameId?: string;
        callGameId?: string;
        hammerGameId?: string;
        rankGameId?: string;
        wallGameId?: string;
    } = {},
) {
    const current = await getPartyGame(partyId);
    const revision = current.revision + 1;
    const { error } = await createSupabaseAdminClient()
        .from("party_games")
        .upsert({
            party_id: partyId,
            kind,
            duel_game_id: ids.duelGameId ?? current.duelGameId,
            time_game_id: ids.timeGameId ?? current.timeGameId,
            call_game_id: ids.callGameId ?? current.callGameId,
            hammer_game_id: ids.hammerGameId ?? current.hammerGameId,
            rank_game_id: ids.rankGameId ?? current.rankGameId,
            wall_game_id: ids.wallGameId ?? current.wallGameId,
            revision,
            ceremony: false,
        });
    if (error) fail(error);
    await publishLobbyInvalidation({ gameSessionId: partyChannel(partyId), revision });
}

// Which game was being played stays as it is, so ending the ceremony changes nothing else.
export async function setCeremony(partyId: string, ceremony: boolean) {
    const current = await getPartyGame(partyId);
    const revision = current.revision + 1;
    const { error } = await createSupabaseAdminClient().from("party_games").upsert({
        party_id: partyId,
        kind: current.kind,
        duel_game_id: current.duelGameId,
        time_game_id: current.timeGameId,
        call_game_id: current.callGameId,
        hammer_game_id: current.hammerGameId,
        rank_game_id: current.rankGameId,
        wall_game_id: current.wallGameId,
        revision,
        ceremony,
    });
    if (error) fail(error);
    await publishLobbyInvalidation({ gameSessionId: partyChannel(partyId), revision });
}

// The Party a game was started from, if it is still the one being played there.
const GAME_COLUMN = {
    duell: "duel_game_id",
    zeit: "time_game_id",
    leitung: "call_game_id",
    hammer: "hammer_game_id",
    rangelei: "rank_game_id",
    revier: "wall_game_id",
} as const;

export async function partyOfGame(kind: keyof typeof GAME_COLUMN, gameId: string) {
    const { data, error } = await createSupabaseAdminClient()
        .from("party_games")
        .select("party_id")
        .eq(GAME_COLUMN[kind], gameId)
        .maybeSingle();
    if (error) fail(error);
    if (!data) return null;
    const party = await createSupabaseAdminClient().from("parties").select("code").eq("id", data.party_id).single();
    if (party.error) fail(party.error);
    return { id: data.party_id, code: party.data!.code };
}
