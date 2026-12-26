import { describe, expect, it } from "vitest";
import {
    applyHostAction,
    applyPlayerAction,
    callBlock,
    CONNECT_MS,
    createCallState,
    settle,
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

    it("runs a topic until the Host starts the next one", () => {
        let state = started();
        expect(callBlock(state, "p1", 3_600_000)).toBeNull();
        state = host(state, { type: "start", round: 2 }, 3_600_000);
        expect([state.round!.number, money(state)]).toEqual([2, [0, 0]]);
    });

    it("locks a wrong caller out for as long as the Host says", () => {
        const wrong = (lockSeconds: number) => {
            const settings = { ...createCallState().settings, lockSeconds };
            const state = host(started(), { type: "settings", settings }, 1500);
            return host(call(state, "Anna", 2000), { type: "wrong", call: 1 }, 6000);
        };
        expect(callBlock(wrong(0), "p1", 6000)).toBeNull();
        expect(callBlock(wrong(120), "p1", 6000 + 119_000)).toBe("locked");
        expect(callBlock(wrong(120), "p1", 6000 + 120_000)).toBeNull();
        const locked = wrong(120);
        expect(call(locked, "Anna", 6001).round!.calls).toEqual([]);
        expect(callBlock(locked, "p2", 6001)).toBeNull();
        // Turning it down lets those out who are waiting.
        const settings = { ...locked.settings, lockSeconds: 0 };
        expect(callBlock(host(locked, { type: "settings", settings }, 7000), "p1", 7000)).toBeNull();
    });

    it("connects half a second after the first call", () => {
        expect(CONNECT_MS).toBe(500);
    });

    it("pauses and goes on", () => {
        let state = host(started(), { type: "pause", paused: true }, 11_000);
        expect(callBlock(state, "p1", 12_000)).toBe("paused");
        state = host(state, { type: "pause", paused: false }, 50_000);
        expect(callBlock(state, "p1", 51_000)).toBeNull();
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

    it("gives away one letter per tap and never the word", () => {
        let state = host(started(), { type: "hint", index: 1, letters: 1 }, 2000);
        state = host(state, { type: "hint", index: 1, letters: 1 }, 2001);
        const term = toCallScreen("t", 1, state, 2002).round!.terms[1];
        expect([term.hint, term.text]).toEqual(["H" + "\u2009_".repeat(6), null]);
        // The last letter stays hidden.
        expect(host(state, { type: "hint", index: 1, letters: 7 }, 2003).round!.terms[1].hint).toBe(1);
    });

    it("seats no more than eight", () => {
        const state = started(["a", "b", "c", "d", "e", "f", "g", "h"]);
        expect(() => player(state, "i", { type: "join", name: "i" }, 0)).toThrow("voll");
    });
});
