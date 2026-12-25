import { beforeEach, describe, expect, it, vi } from "vitest";

const { getPlayerId, getPlayerPartySnapshot, castPictureCaptionBallot, submitPictureCaption } = vi.hoisted(() => ({
    getPlayerId: vi.fn(),
    getPlayerPartySnapshot: vi.fn(),
    castPictureCaptionBallot: vi.fn(),
    submitPictureCaption: vi.fn(),
}));

vi.mock("@/lib/player/identity", () => ({ getPlayerId }));
vi.mock("@/lib/player/parties", () => ({
    getPlayerPartySnapshot,
    castPictureCaptionBallot,
    submitPictureCaption,
    changeNickname: vi.fn(),
    setReady: vi.fn(),
}));
vi.mock("@/lib/realtime/lobby-invalidation", () => ({ publishLobbyInvalidation: vi.fn() }));

import { POST as ballot } from "./ballot/route";
import { POST as caption } from "./caption/route";
import { GET } from "./route";

const context = { params: Promise.resolve({ partyCode: "ABC123" }) };
const id = "11111111-1111-4111-8111-111111111111";
const post = (body: unknown) => new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) });

beforeEach(() => {
    vi.clearAllMocks();
    getPlayerId.mockResolvedValue("22222222-2222-4222-8222-222222222222");
});

describe("what a Player's phone is told", () => {
    // The phone shows "you are out" on 404, so a hiccup of the database must not look like one.
    it.each([
        ["not a member", () => getPlayerPartySnapshot.mockResolvedValue(null), 404],
        ["database trouble", () => getPlayerPartySnapshot.mockRejectedValue(new Error("down")), 503],
    ])("reading when %s", async (_, arrange, status) => {
        arrange();
        expect((await GET(new Request("http://localhost/x"), context)).status).toBe(status);
    });

    it.each([
        ["ballot_already_cast", 409],
        ["not_your_turn", 409],
        ["turn_expired", 409],
        ["voting_paused", 409],
        ["stale_revision", 409],
        ["connection reset", 503],
    ])("voting that fails with %s", async (message, status) => {
        castPictureCaptionBallot.mockRejectedValue(new Error(message));
        expect((await ballot(post({ commandId: id, expectedRevision: 1, candidateId: id }), context)).status).toBe(
            status,
        );
    });

    it.each([
        ["invalid_caption", 400],
        ["captioning_closed", 409],
        ["connection reset", 503],
    ])("a caption that fails with %s", async (message, status) => {
        submitPictureCaption.mockRejectedValue(new Error(message));
        expect((await caption(post({ commandId: id, roundId: id, caption: "Hi" }), context)).status).toBe(status);
    });
});
