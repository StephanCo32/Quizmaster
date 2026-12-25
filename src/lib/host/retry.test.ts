import { describe, expect, it } from "vitest";
import { hostSituation, sendHostCommand, type HostView } from "./retry";

const view = (revision: number, turn: string | null = "Anna") =>
    ({
        party: { game_session_id: "s", game_session_state: "live", revision },
        rounds: [
            {
                round_id: "r",
                state: "active",
                phase: "voting",
                current_turn_nickname: turn,
                paused_remaining_seconds: null,
                turn_paused_remaining_seconds: null,
            },
        ],
    }) as unknown as HostView;

// Answers with the given statuses in turn and remembers the revisions it was asked with.
function server(...statuses: number[]) {
    const revisions: number[] = [];
    return {
        revisions,
        attempt: async (revision: number) => {
            revisions.push(revision);
            return new Response(null, { status: statuses[revisions.length - 1] ?? 200 });
        },
    };
}

const sameAs = (seen: HostView) => (now: HostView) => hostSituation(now) === hostSituation(seen);

describe("sendHostCommand", () => {
    it("sends again when only Players moved the revision", async () => {
        const { attempt, revisions } = server(409, 409);
        let revision = 5;
        const response = await sendHostCommand(attempt, 5, async () => view(++revision), sameAs(view(5)));
        expect(response.status).toBe(200);
        expect(revisions).toEqual([5, 6, 7]);
    });

    it("does not skip the next Player when the turn has already passed", async () => {
        const { attempt, revisions } = server(409);
        const response = await sendHostCommand(attempt, 5, async () => view(6, "Ben"), sameAs(view(5)));
        expect(response.status).toBe(409);
        expect(revisions).toEqual([5]);
    });

    it("gives up when the refusal had another reason", async () => {
        const { attempt, revisions } = server(409, 409);
        await sendHostCommand(attempt, 5, async () => view(5), sameAs(view(5)));
        expect(revisions).toEqual([5]);
    });

    it("stops after three retries, and leaves other answers alone", async () => {
        const busy = server(409, 409, 409, 409, 409);
        let revision = 1;
        expect(
            (
                await sendHostCommand(
                    busy.attempt,
                    1,
                    async () => view(++revision),
                    () => true,
                )
            ).status,
        ).toBe(409);
        expect(busy.revisions).toHaveLength(4);
        const broken = server(503);
        await sendHostCommand(
            broken.attempt,
            1,
            async () => view(2),
            () => true,
        );
        expect(broken.revisions).toHaveLength(1);
    });
});
