import { NextResponse } from "next/server";
import { z } from "zod";
import { repeatedName } from "@/lib/duel/game";
import { createGame } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";
import { applyPlayerAction as seatBidder, DEFAULT_SETTINGS } from "@/lib/hammer/game";
import { changeHammerGame, createHammerGame } from "@/lib/hammer/store";
import { applyPlayerAction as seatCaller } from "@/lib/leitung/game";
import { changeCallGame, createCallGame } from "@/lib/leitung/store";
import { choosePartyGame, getPartyGame, ownsParty, partyPlayers, seatToken, setCeremony } from "@/lib/party-game/store";
import { gameIdOf } from "@/lib/party-game/types";
import { applyPlayerAction as seatRanker } from "@/lib/rangelei/game";
import { changeRankGame, createRankGame } from "@/lib/rangelei/store";
import { breaksSchema } from "@/lib/wall/game";
import { createWallGame } from "@/lib/wall/store";
import { applyPlayerAction, DEFAULT_MINUTES, DEFAULT_ROUNDS, MAX_PLAYERS } from "@/lib/zeit/game";
import { changeTimeGame, createTimeGame } from "@/lib/zeit/store";

const schema = z.discriminatedUnion("kind", [
    z.object({ kind: z.null() }),
    z.object({ kind: z.literal("ehrung"), show: z.boolean() }),
    z.object({ kind: z.literal("quizmaster") }),
    // resume: take up the last game of this kind instead of starting a new one.
    z.object({
        kind: z.literal("duell"),
        resume: z.boolean().optional(),
        startMoney: z.number().int().min(1).max(1_000_000).optional(),
    }),
    z.object({
        kind: z.literal("zeit"),
        resume: z.boolean().optional(),
        rounds: z.number().int().min(1).max(100).optional(),
        minutes: z.number().int().min(1).max(120).optional(),
    }),
    z.object({ kind: z.literal("leitung"), resume: z.boolean().optional() }),
    z.object({
        kind: z.literal("rangelei"),
        resume: z.boolean().optional(),
        lives: z.number().int().min(1).max(9).optional(),
    }),
    z.object({ kind: z.literal("wall"), resume: z.boolean().optional(), breaks: breaksSchema.optional() }),
    z.object({
        kind: z.literal("hammer"),
        resume: z.boolean().optional(),
        startMoney: z.number().int().min(1).max(1_000_000).optional(),
    }),
]);
const refuse = (error: string, status = 409) => NextResponse.json({ error }, { status });

export async function POST(request: Request, context: { params: Promise<{ partyId: string }> }) {
    const host = await getHost();
    const partyId = z
        .string()
        .uuid()
        .safeParse((await context.params).partyId);
    if (!host || !partyId.success || !(await ownsParty(host.id, partyId.data))) return refuse("not_found", 404);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return refuse("invalid_request", 400);
    const choice = parsed.data;
    const id = partyId.data;

    if (choice.kind === "ehrung") {
        await setCeremony(id, choice.show);
        return NextResponse.json({ url: `/host/parties/${id}` });
    }
    if (choice.kind === null || choice.kind === "quizmaster") {
        await choosePartyGame(id, choice.kind);
        return NextResponse.json({ url: `/host/parties/${id}` });
    }
    const last = await getPartyGame(id);
    const lastId = gameIdOf(last, choice.kind);
    if (choice.resume && lastId) {
        await choosePartyGame(id, choice.kind);
        return NextResponse.json({ url: `/host/${choice.kind}/${lastId}` });
    }
    const players = await partyPlayers(id);
    if (players.length > MAX_PLAYERS) return refuse(`Höchstens ${MAX_PLAYERS} Spieler. Bitte jemanden entfernen.`);

    if (choice.kind === "duell") {
        const names = players.map((player) => player.name);
        if (names.length < 2) return refuse("Für das Duell braucht es mindestens 2 Spieler.");
        if (repeatedName(names) !== undefined) return refuse("Zwei Spieler heißen gleich.");
        const gameId = await createGame(host.id, "Spieleabend", names, choice.startMoney ?? 1000, {});
        await choosePartyGame(id, "duell", { duelGameId: gameId });
        return NextResponse.json({ url: `/host/duell/${gameId}` });
    }
    if (players.length === 0) return refuse("Es ist noch niemand in der Lobby.");
    if (choice.kind === "wall") {
        if (players.length < 2) return refuse("Für Wall Go braucht es mindestens 2 Spieler.");
        const seats = players.map((player) => ({ token: seatToken(player.playerId), name: player.name }));
        const gameId = await createWallGame(
            host.id,
            "Spieleabend",
            seats,
            choice.breaks === undefined ? {} : { breaks: choice.breaks },
        );
        await choosePartyGame(id, "wall", { wallGameId: gameId });
        return NextResponse.json({ url: `/host/wall/${gameId}` });
    }
    if (choice.kind === "leitung") {
        const gameId = await createCallGame(host.id, "Spieleabend");
        await changeCallGame(gameId, (state) =>
            players.reduce(
                (next, player) =>
                    seatCaller(
                        next,
                        seatToken(player.playerId),
                        { type: "join", name: player.name },
                        Date.now(),
                        Math.random,
                        () => crypto.randomUUID(),
                    ),
                state,
            ),
        );
        await choosePartyGame(id, "leitung", { callGameId: gameId });
        return NextResponse.json({ url: `/host/leitung/${gameId}` });
    }
    if (choice.kind === "rangelei") {
        const gameId = await createRankGame(host.id, "Spieleabend", choice.lives ? { lives: choice.lives } : {});
        await changeRankGame(gameId, (state) =>
            players.reduce(
                (next, player) =>
                    seatRanker(next, seatToken(player.playerId), { type: "join", name: player.name }, Date.now(), () =>
                        crypto.randomUUID(),
                    ),
                state,
            ),
        );
        await choosePartyGame(id, "rangelei", { rankGameId: gameId });
        return NextResponse.json({ url: `/host/rangelei/${gameId}` });
    }
    if (choice.kind === "hammer") {
        const startMoney = choice.startMoney ?? DEFAULT_SETTINGS.startMoney;
        const gameId = await createHammerGame(host.id, "Spieleabend", { startMoney });
        await changeHammerGame(gameId, (state) =>
            players.reduce(
                (next, player) =>
                    seatBidder(next, seatToken(player.playerId), { type: "join", name: player.name }, Date.now(), () =>
                        crypto.randomUUID(),
                    ),
                state,
            ),
        );
        await choosePartyGame(id, "hammer", { hammerGameId: gameId });
        return NextResponse.json({ url: `/host/hammer/${gameId}` });
    }
    const gameId = await createTimeGame(
        host.id,
        "Spieleabend",
        choice.rounds ?? DEFAULT_ROUNDS,
        choice.minutes ?? DEFAULT_MINUTES,
    );
    await changeTimeGame(gameId, (state) =>
        players.reduce(
            (next, player) =>
                applyPlayerAction(
                    next,
                    seatToken(player.playerId),
                    { type: "join", name: player.name },
                    Date.now(),
                    () => crypto.randomUUID(),
                ),
            state,
        ),
    );
    await choosePartyGame(id, "zeit", { timeGameId: gameId });
    return NextResponse.json({ url: `/host/zeit/${gameId}` });
}
