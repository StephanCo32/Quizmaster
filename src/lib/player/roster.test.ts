import { describe, expect, it } from "vitest";
import { isStaleRoster } from "./roster";

const roster = (game_session_id: string, session_revision: number) => [{ game_session_id, session_revision }];

describe("isStaleRoster", () => {
    it("accepts a successor Game session although its revision restarts", () => {
        expect(isStaleRoster(roster("first", 40), roster("second", 0))).toBe(false);
    });

    it("rejects an older revision of the same Game session", () => {
        expect(isStaleRoster(roster("first", 40), roster("first", 39))).toBe(true);
    });

    it("accepts the same or a newer revision", () => {
        expect(isStaleRoster(roster("first", 40), roster("first", 40))).toBe(false);
        expect(isStaleRoster(roster("first", 40), roster("first", 41))).toBe(false);
    });
});
