import { describe, expect, it } from "vitest";
import {
    applyHostAction,
    applyPlayerAction,
    champions,
    COUNTDOWN_MS,
    createTimeState,
    formatTime,
    GRACE_MS,
    settle,
    TimeRuleError,
    toPlayerView,
    toTimeScreen,
    type HostAction,
    type PlayerAction,
    type TimeState,
} from "./game";

let ids = 0;
const newId = () => `id-${++ids}`;
const START = 1_000_000;
const CLOCK = START + COUNTDOWN_MS;

const host = (state: TimeState, action: HostAction, now = START) => applyHostAction(state, action, now, newId);
const player = (state: TimeState, token: string, action: PlayerAction, now = START) =>
    applyPlayerAction(state, token, action, now, newId);

function table(names = ["Anna", "Ben", "Carla"], rounds = 16) {
    return names.reduce((state, name) => player(state, name, { type: "join", name }), createTimeState(rounds, 10));
}

// Everyone presses in the countdown and lets go after the given number of seconds.
function play(state: TimeState, seconds: Record<string, number>) {
    const round = state.history.length + 1;
    let next = host(state, { type: "start", round });
    for (const token of Object.keys(seconds)) next = player(next, token, { type: "press", round });
    for (const [token, value] of Object.entries(seconds).sort((a, b) => a[1] - b[1]))
        next = player(next, token, { type: "release", round, ms: value * 1000 }, CLOCK + value * 1000);
    return next;
}

const seat = (state: TimeState, name: string) => state.players.find((item) => item.name === name)!;

describe("a round", () => {
    it("goes to the longest hold, and everyone pays their own time", () => {
        const state = play(table(), { Anna: 3, Ben: 20, Carla: 8 });
        expect(state.current).toBeNull();
        expect(seat(state, "Ben")).toMatchObject({ wins: 1, remainingMs: 580_000 });
        expect(seat(state, "Anna")).toMatchObject({ wins: 0, remainingMs: 597_000 });
        expect(seat(state, "Carla").remainingMs).toBe(592_000);
    });

    it("charges nothing for letting go before the clock starts", () => {
        let state = host(table(), { type: "start", round: 1 });
        state = player(state, "Anna", { type: "press", round: 1 });
        state = player(state, "Ben", { type: "press", round: 1 });
        state = player(state, "Anna", { type: "release", round: 1, ms: -2000 }, START + 3000);
        state = player(state, "Ben", { type: "release", round: 1, ms: 4000 }, CLOCK + 4000);
        expect(seat(state, "Anna").remainingMs).toBe(600_000);
        expect(seat(state, "Ben").wins).toBe(1);
    });

    it("does not count when nobody presses", () => {
        const state = settle(host(table(), { type: "start", round: 1 }), CLOCK + GRACE_MS);
        expect(state).toMatchObject({ current: null, voided: true, history: [] });
    });

    it("has no winner on exactly the same time", () => {
        const state = play(table(), { Anna: 5, Ben: 5 });
        expect(state.history[0].winnerId).toBeNull();
        expect(seat(state, "Anna").remainingMs).toBe(595_000);
    });

    it("takes nobody in once the clock has run for a moment", () => {
        let state = host(table(), { type: "start", round: 1 });
        state = player(state, "Anna", { type: "press", round: 1 });
        state = player(state, "Ben", { type: "press", round: 1 }, CLOCK + GRACE_MS);
        expect(state.current!.holding).toEqual([seat(state, "Anna").id]);
    });

    it("ends an empty pool by itself", () => {
        let state = table();
        state = host(state, { type: "adjust", playerId: seat(state, "Anna").id, remainingMs: 2000, wins: 0 });
        state = host(state, { type: "start", round: 1 });
        state = player(state, "Anna", { type: "press", round: 1 });
        state = settle(state, CLOCK + 2000);
        expect(seat(state, "Anna")).toMatchObject({ remainingMs: 0, wins: 1 });
    });

    it("lets the Host release a phone that is gone", () => {
        let state = host(table(), { type: "start", round: 1 });
        state = player(state, "Anna", { type: "press", round: 1 });
        state = host(state, { type: "release-player", playerId: seat(state, "Anna").id }, CLOCK + 7000);
        expect(seat(state, "Anna").remainingMs).toBe(593_000);
    });

    it("can be cancelled and taken back", () => {
        let state = host(table(), { type: "start", round: 1 });
        state = player(state, "Anna", { type: "press", round: 1 });
        expect(host(state, { type: "cancel" }).players).toEqual(state.players);

        const played = play(table(), { Anna: 9, Ben: 2 });
        const undone = host(played, { type: "undo", round: 1 });
        expect(undone.history).toEqual([]);
        expect(seat(undone, "Anna")).toMatchObject({ wins: 0, remainingMs: 600_000 });
        // A second click on the same button changes nothing.
        expect(host(undone, { type: "undo", round: 1 })).toBe(undone);
    });

    it("ignores a release that was sent twice or comes for an old round", () => {
        const state = play(table(), { Anna: 3, Ben: 4 });
        expect(player(state, "Anna", { type: "release", round: 1, ms: 9000 })).toBe(state);
    });
});

describe("the game", () => {
    it("ends after the last round with the most wins", () => {
        let state = table(["Anna", "Ben"], 3);
        for (const [anna, ben] of [
            [2, 1],
            [1, 3],
            [4, 1],
        ])
            state = play(state, { Anna: anna, Ben: ben });
        expect(state.finished).toBe(true);
        expect(champions(state)).toEqual(["Anna"]);
        expect(host(state, { type: "start", round: 4 })).toBe(state);
    });

    it("seats at most eight, and the same name takes its seat back", () => {
        let state = table(["1", "2", "3", "4", "5", "6", "7", "8"]);
        expect(() => player(state, "x", { type: "join", name: "Neun" })).toThrow(TimeRuleError);
        state = player(state, "new-phone", { type: "join", name: "3" });
        expect(state.players).toHaveLength(8);
        expect(toPlayerView(1, state, "new-phone", START).you?.name).toBe("3");
    });

    it("tells a phone no times at all, and the screen nothing about others", () => {
        let state = host(table(), { type: "start", round: 1 });
        state = player(state, "Anna", { type: "press", round: 1 });
        state = player(state, "Ben", { type: "press", round: 1 });
        state = player(state, "Ben", { type: "release", round: 1, ms: 3000 }, CLOCK + 3000);
        const phone = JSON.stringify(toPlayerView(1, state, "Carla", CLOCK + 4000));
        const screen = JSON.stringify(toTimeScreen("t", 1, state, CLOCK + 4000));
        for (const secret of ["times", "players", "Anna", "Ben", "token", "remainingMs", "600000"])
            expect(phone).not.toContain(secret);
        expect(screen).not.toContain("3000");
        expect(screen).not.toContain("holding");
    });

    it("writes times with tenths", () => {
        expect(formatTime(600_000)).toBe("10:00,0");
        expect(formatTime(61_250)).toBe("1:01,2");
    });
});
