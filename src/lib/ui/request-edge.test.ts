import { afterEach, describe, expect, it, vi } from "vitest";
import { duelRequest } from "@/components/duel/request";
import { send } from "./send";

const answer = (status: number, body: string) =>
    vi.stubGlobal(
        "fetch",
        vi.fn(async () => new Response(body, { status })),
    );

afterEach(() => vi.unstubAllGlobals());

describe("requests from a phone", () => {
    it("turns a dead network into an answer the screen can handle", async () => {
        vi.stubGlobal(
            "fetch",
            vi.fn(async () => {
                throw new TypeError("offline");
            }),
        );
        expect((await send("/x")).ok).toBe(false);
    });

    it.each([
        [400, '{"error":"invalid_request"}', "Eingabe unvollständig"],
        [404, '{"error":"not_found"}', "neu anmelden"],
        [409, '{"error":"Erst den Topf verteilen."}', "Erst den Topf verteilen."],
        [500, "<html>oops</html>", "Das hat nicht geklappt."],
        [200, "not json", "Das hat nicht geklappt."],
    ])("explains a %i in words", async (status, body, message) => {
        answer(status, body);
        await expect(duelRequest("/x", "POST", {})).rejects.toThrow(message);
    });
});
