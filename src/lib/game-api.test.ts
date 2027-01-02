import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

const host = vi.hoisted(() => ({ current: null as { id: string } | null }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/host/session", () => ({ getHost: async () => host.current }));

import { hostRoutes, playerRoutes, screenRoute } from "./game-api";

const id = "11111111-1111-4111-8111-111111111111";
const context = (gameId = id) => ({ params: Promise.resolve({ gameId }) });
const post = (body: unknown, headers: Record<string, string> = {}) =>
    new Request("http://test", { method: "POST", body: JSON.stringify(body), headers });

class Refused extends Error {}
const game = { title: "Spiel", revision: 3, state: "x" };
const schema = z.object({ type: z.literal("go") });
const shared = {
    read: async () => game,
    view: () => ({ revision: game.revision }),
    schema,
    ruleError: Refused,
};
const answer = async (response: Response) => [response.status, await response.json()];

describe("the API of a game", () => {
    it("shows and changes a game only to its Host", async () => {
        const read = vi.fn(shared.read);
        const run = vi.fn(async () => game);
        const routes = hostRoutes({ ...shared, read, run });

        host.current = null;
        expect((await routes.GET(new Request("http://test"), context())).status).toBe(404);
        expect((await routes.POST(post({ type: "go" }), context())).status).toBe(404);
        expect(read).not.toHaveBeenCalled();
        expect(run).not.toHaveBeenCalled();

        host.current = { id: "host" };
        expect((await routes.GET(new Request("http://test"), context("nonsense"))).status).toBe(404);
        expect((await routes.GET(new Request("http://test"), context())).status).toBe(200);
        expect(read).toHaveBeenCalledWith(id, "host");
    });

    it("answers a bad command, a broken rule, a failed save and a missing game", async () => {
        host.current = { id: "host" };
        const run = vi.fn<() => Promise<typeof game | null>>(async () => game);
        const routes = hostRoutes({ ...shared, run });
        const send = async (body: unknown) => answer(await routes.POST(post(body), context()));

        expect(await send({ type: "stop" })).toEqual([400, { error: "invalid_request" }]);
        expect(await send({ type: "go" })).toEqual([200, { revision: 3 }]);
        run.mockRejectedValueOnce(new Refused("Nicht jetzt."));
        expect(await send({ type: "go" })).toEqual([409, { error: "Nicht jetzt." }]);
        run.mockRejectedValueOnce(new Error("database"));
        expect(await send({ type: "go" })).toEqual([503, { error: "Speichern fehlgeschlagen." }]);
        run.mockResolvedValueOnce(null);
        expect(await send({ type: "go" })).toEqual([404, { error: "not_found" }]);
    });

    it("knows a phone by its key", async () => {
        const run = vi.fn(async () => game);
        const routes = playerRoutes({ ...shared, view: (_game, token) => ({ token }), run });

        expect((await routes.GET(new Request("http://test"), context())).status).toBe(404);
        const keyed = { "x-zeit-token": id };
        expect(await answer(await routes.POST(post({ type: "go" }, keyed), context()))).toEqual([200, { token: id }]);
        expect(run).toHaveBeenCalledWith({ gameId: id, token: id }, { type: "go" }, expect.any(Number));
    });

    it("shows the shared screen to anybody who has the id", async () => {
        host.current = null;
        const route = screenRoute(shared.read, shared.view);
        expect((await route(new Request("http://test"), context())).status).toBe(200);
        expect((await route(new Request("http://test"), context("nonsense"))).status).toBe(404);
    });
});
