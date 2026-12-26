import { describe, expect, it } from "vitest";
import {
    applyHostAction,
    applyPlayerAction,
    callBlock,
    CONNECT_MS,
    createCallState,
    LOCK_MS,
    settle,
    timeLeft,
    toCallScreen,
    type CallState,
    type HostAction,
    type PlayerAction,
} from "./game";

const TOPIC = { title: "Vogel mit 2 H", terms: ["Rotkehlchen", "Habicht"], source: "" };
let ids = 0;
const player = (state: CallState, token: string, action: PlayerAction, now: number, random = 0) =>
    applyPlayerAction(
        state,
        token,
        action,
        now,
        () => random,
        () => `p${++ids}`,
    );
const host = (state: CallState, action: HostAction, now: number) => applyHostAction(state, action, now, TOPIC);

function started(names = ["Anna", "Ben"]) {
    ids = 0;
    let state = createCallState();
    for (const name of names) state = player(state, name, { type: "join", name }, 0);
    return host(state, { type: "start", round: 1 }, 1000);
}
const call = (state: CallState, who: string, now: number, random = 0) =>
    player(state, who, { type: "call", round: 1 }, now, random);
const money = (state: CallState) => state.players.map((p) => p.money);

describe("Heiße Leitung", () => {
    it("never sends a covered word to the TV", () => {
        expect(JSON.stringify(toCallScreen("t", 1, started(), 1000))).not.toContain("Habicht");
    });

    it("puts one of the callers through, the same one for every reader", () => {
        let state = call(started(), "Anna", 2000, 0.000001);
        state = call(state, "Ben", 2100, 0.9);
        expect(state.round!.calls).toEqual(["p1", "p2"]);
        expect(settle(state, 2000 + CONNECT_MS - 1).round!.line).toBeNull();
        expect(settle(state, 2000 + CONNECT_MS).round!.line).toBe("p2");
        expect(settle(state, 9999).round!.line).toBe("p2");
    });

    it("pays for a right answer once, even when the tap is sent twice", () => {
        let state = call(started(), "Anna", 2000);
        state = host(state, { type: "right", index: 1, call: 1 }, 8000);
        state = host(state, { type: "right", index: 0, call: 1 }, 8001);
        expect(money(state)).toEqual([10, 0]);
        expect(state.round!.terms.map((t) => t.open)).toEqual([false, true]);
    });

    it("stops the clock while somebody is on the line", () => {
        const state = settle(call(started(), "Anna", 11_000), 60_000);
        expect(timeLeft(state.round!, 60_000)).toBe(90_000 - (11_000 + CONNECT_MS - 1000));
    });

    it("locks a wrong caller out for a while", () => {
        let state = call(started(), "Anna", 2000);
        state = host(state, { type: "wrong", call: 1 }, 6000);
        expect(callBlock(state, "p1", 6001)).toBe("locked");
        expect(call(state, "Anna", 6001).round!.calls).toEqual([]);
        expect(callBlock(state, "p2", 6001)).toBeNull();
        expect(callBlock(state, "p1", 6000 + LOCK_MS)).toBeNull();
    });

    it("takes no calls once the time is up, and takes them again with more time", () => {
        let state = started();
        expect(callBlock(state, "p1", 91_000)).toBe("time");
        state = host(state, { type: "more-time" }, 95_000);
        expect(callBlock(state, "p1", 95_001)).toBeNull();
    });

    it("pauses and goes on", () => {
        let state = host(started(), { type: "pause", paused: true }, 11_000);
        expect(callBlock(state, "p1", 12_000)).toBe("paused");
        state = host(state, { type: "pause", paused: false }, 50_000);
        expect(timeLeft(state.round!, 51_000)).toBe(79_000);
    });

    it("ends the round with the last word and shows everything", () => {
        let state = host(started(), { type: "open", index: 0 }, 2000);
        state = call(state, "Ben", 3000);
        state = host(state, { type: "right", index: 1, call: 1 }, 9000);
        expect(state.round!.over).toBe(true);
        expect(money(state)).toEqual([0, 10]);
    });

    it("takes a wrong verdict back, and a cancelled round leaves no money behind", () => {
        let state = call(started(), "Anna", 2000);
        state = host(state, { type: "right", index: 0, call: 1 }, 8000);
        const covered = host(state, { type: "cover", index: 0 }, 9000);
        expect(money(covered)).toEqual([0, 0]);
        const cancelled = host(state, { type: "cancel-round" }, 9000);
        expect([money(cancelled), cancelled.round, cancelled.roundsPlayed]).toEqual([[0, 0], null, 0]);
    });

    it("ends a round nobody called in without any money", () => {
        const state = host(started(), { type: "end-round" }, 100_000);
        expect([money(state), state.round!.over]).toEqual([[0, 0], true]);
    });

    it("starts one round for two taps", () => {
        const state = host(started(), { type: "start", round: 1 }, 2000);
        expect(state.roundsPlayed).toBe(1);
    });

    it("frees the line when the caller is taken out, and lets them back in", () => {
        let state = settle(call(started(), "Anna", 2000), 9000);
        state = host(state, { type: "set-out", playerId: "p1", out: true }, 9000);
        expect(state.round!.line).toBeNull();
        expect(call(state, "Anna", 9500).round!.calls).toEqual([]);
        state = host(state, { type: "set-out", playerId: "p1", out: false }, 9600);
        expect(call(state, "Anna", 9700).round!.calls).toEqual(["p1"]);
    });

    it("gives a new phone with the same name the old seat", () => {
        const state = player(started(), "new-phone", { type: "join", name: "anna" }, 2000);
        expect(state.players.map((p) => p.token)).toEqual(["new-phone", "Ben"]);
    });

    it("seats no more than eight", () => {
        const state = started(["a", "b", "c", "d", "e", "f", "g", "h"]);
        expect(() => player(state, "i", { type: "join", name: "i" }, 0)).toThrow("voll");
    });
});
