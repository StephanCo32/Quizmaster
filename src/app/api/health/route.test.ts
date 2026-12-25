import { afterEach, describe, expect, it, vi } from "vitest";

import { GET } from "./route";

vi.mock("server-only", () => ({}));

describe("GET /api/health", () => {
    afterEach(() => {
        vi.unstubAllEnvs();
        vi.unstubAllGlobals();
    });

    it("reports healthy when Supabase is reachable", async () => {
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
        vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
        const fetchMock = vi.fn().mockImplementation(async () => new Response("[]", { status: 200 }));
        vi.stubGlobal("fetch", fetchMock);

        const response = await GET();

        expect(response.status).toBe(200);
        await expect(response.json()).resolves.toEqual({
            status: "ok",
            services: { supabase: "ok" },
        });
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(String(fetchMock.mock.calls[1]?.[0])).toBe(
            "https://project.supabase.co/rest/v1/duel_categories?select=name&limit=1",
        );
        expect(fetchMock.mock.calls[0]?.[0]).toBe("https://project.supabase.co/auth/v1/health");
    });

    it("is degraded when the database does not answer a read", async () => {
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
        vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
        vi.stubGlobal(
            "fetch",
            vi
                .fn()
                .mockImplementation(
                    async (url: unknown) => new Response("{}", { status: String(url).includes("/rest/") ? 500 : 200 }),
                ),
        );

        expect((await GET()).status).toBe(503);
    });

    it("returns a sanitized degraded response when Supabase cannot be reached", async () => {
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
        vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "publishable-key");
        vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role-key");
        vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("secret detail")));

        const response = await GET();

        expect(response.status).toBe(503);
        await expect(response.json()).resolves.toEqual({
            status: "degraded",
            services: { supabase: "unavailable" },
        });
    });
});
