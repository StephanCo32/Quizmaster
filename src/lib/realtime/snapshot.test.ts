import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, httpSend } = vi.hoisted(() => ({ rpc: vi.fn(), httpSend: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
    createSupabaseAdminClient: () => ({ rpc, channel: () => ({ httpSend }), removeChannel: async () => "ok" }),
}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));

import { getDisplayPartySnapshot } from "@/lib/display/sessions";
import { getPlayerPartySnapshot } from "@/lib/player/parties";

describe.each([
    ["Player", getPlayerPartySnapshot],
    ["Display", getDisplayPartySnapshot],
] as const)("%s snapshot request budget", (_role, getSnapshot) => {
    beforeEach(() => vi.clearAllMocks());

    it("costs one database call and announces nothing for a live round", async () => {
        rpc.mockResolvedValue({ data: { advanced: null, canonicalCode: "ABC123" }, error: null });

        await expect(getSnapshot("viewer-1", "ABC123")).resolves.toEqual({ canonicalCode: "ABC123" });
        expect(rpc).toHaveBeenCalledOnce();
        expect(httpSend).not.toHaveBeenCalled();
    });

    it("announces a round this read advanced", async () => {
        const advanced = { gameSessionId: "session-1", revision: 5 };
        rpc.mockResolvedValue({ data: { advanced, canonicalCode: "ABC123" }, error: null });

        await getSnapshot("viewer-1", "ABC123");

        expect(rpc).toHaveBeenCalledOnce();
        expect(httpSend).toHaveBeenCalledExactlyOnceWith("projection-invalidated", advanced);
    });
});
