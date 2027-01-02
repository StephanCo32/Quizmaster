// The API of the games that keep one document per game: who asks, which game, and what they get back.
// A route file says how its game is read, changed and shown; the answers are the same for all.
import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";

export type GameContext = { params: Promise<{ gameId: string }> };
type Game<State> = { title: string; revision: number; state: State };
// One read per game for every page. A game whose state changes by time passing reads it settled.
type Read<State> = (gameId: string, hostId?: string) => Promise<Game<State> | null>;
type Schema<Action> = z.ZodType<Action>;
type RuleError = new (message: string) => Error;

const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });
const uuid = z.string().uuid();

async function gameOf(context: GameContext) {
    const id = uuid.safeParse((await context.params).gameId);
    return id.success ? id.data : null;
}

// The signed-in Host, and a game id that can be one.
async function asHost(context: GameContext) {
    const host = await getHost();
    const gameId = await gameOf(context);
    return host && gameId ? { hostId: host.id, gameId } : null;
}

// A phone's own random key says which seat is asking; no account needed.
async function asPlayer(request: Request, context: GameContext) {
    const gameId = await gameOf(context);
    const token = uuid.safeParse(request.headers.get("x-zeit-token"));
    return gameId && token.success ? { gameId, token: token.data } : null;
}

// Reads the command, runs it and answers with what the game looks like afterwards.
async function command<Action, State>(
    request: Request,
    schema: Schema<Action>,
    ruleError: RuleError,
    // "arrived" stays the same, however often a command has to be applied again.
    run: (action: Action, arrived: number) => Promise<Game<State> | null>,
    view: (game: Game<State>) => unknown,
) {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const arrived = Date.now();
    try {
        const game = await run(parsed.data, arrived);
        return game ? NextResponse.json(view(game)) : notFound();
    } catch (error) {
        if (error instanceof ruleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}

export function hostRoutes<Action, State>(game: {
    read: Read<State>;
    view: (game: Game<State>) => unknown;
    schema: Schema<Action>;
    ruleError: RuleError;
    run: (access: { hostId: string; gameId: string }, action: Action) => Promise<Game<State> | null>;
}) {
    return {
        async GET(_request: Request, context: GameContext) {
            const access = await asHost(context);
            const found = access && (await game.read(access.gameId, access.hostId));
            return found ? NextResponse.json(game.view(found)) : notFound();
        },
        async POST(request: Request, context: GameContext) {
            const access = await asHost(context);
            if (!access) return notFound();
            const run = (action: Action) => game.run(access, action);
            return command(request, game.schema, game.ruleError, run, game.view);
        },
    };
}

export function hostDelete(remove: (hostId: string, gameId: string) => Promise<void>) {
    return async (_request: Request, context: GameContext) => {
        const access = await asHost(context);
        if (!access) return notFound();
        await remove(access.hostId, access.gameId);
        return NextResponse.json({ deleted: true });
    };
}

export function playerRoutes<Action, State>(game: {
    read: Read<State>;
    view: (game: Game<State>, token: string) => unknown;
    schema: Schema<Action>;
    ruleError: RuleError;
    run: (access: { gameId: string; token: string }, action: Action, arrived: number) => Promise<Game<State> | null>;
}) {
    return {
        async GET(request: Request, context: GameContext) {
            const access = await asPlayer(request, context);
            const found = access && (await game.read(access.gameId));
            return access && found ? NextResponse.json(game.view(found, access.token)) : notFound();
        },
        async POST(request: Request, context: GameContext) {
            const access = await asPlayer(request, context);
            if (!access) return notFound();
            return command(
                request,
                game.schema,
                game.ruleError,
                (action, arrived) => game.run(access, action, arrived),
                (changed) => game.view(changed, access.token),
            );
        },
    };
}

// The shared screen is public: the unguessable game id is the key, so a view must not give away secrets.
export function screenRoute<State>(read: Read<State>, view: (game: Game<State>) => unknown) {
    return async (_request: Request, context: GameContext) => {
        const gameId = await gameOf(context);
        const found = gameId && (await read(gameId));
        return found ? NextResponse.json(view(found)) : notFound();
    };
}
