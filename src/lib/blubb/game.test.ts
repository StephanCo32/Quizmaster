import { describe, expect, it } from "vitest";
import {
    angleTo,
    center,
    colorCount,
    disarm,
    inDanger,
    rowEvery,
    shotsLeft,
    newGame,
    ROWS,
    SHOOTER,
    shoot,
    swap,
    takePowerUp,
    trace,
    type Bubble,
    type State,
} from "./game";

// A repeatable stand-in for chance.
function seeded(seed = 1) {
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

// Rows as text: a digit is a colour, a dot is free. The top row is not indented.
function board(rows: string[], more: Partial<State> = {}): State {
    return {
        ...newGame(seeded()),
        shift: 0,
        rows: rows.map((row) => [...row].map((ch): Bubble | null => (ch === "." ? null : { color: Number(ch) }))),
        current: 0,
        next: 1,
        ...more,
    };
}

const aim = (state: State, row: number, col: number) => angleTo(center(state, { row, col }))!;
const count = (state: State) => state.rows.flat().filter(Boolean).length;

describe("aiming", () => {
    it("flies straight up to the ceiling when nothing is in the way", () => {
        const result = trace(board([]), 0);
        expect(result.cell).toEqual({ row: 0, col: 4 });
        expect(result.hit).toBeNull();
    });

    it("bounces off a wall", () => {
        const result = trace(board([]), 1.2);
        expect(result.path.length).toBeGreaterThan(2);
        expect(result.cell.row).toBe(0);
    });

    it("takes no aim below the launcher", () => {
        expect(angleTo({ x: 10, y: SHOOTER.y + 20 })).toBeNull();
    });
});

describe("a shot", () => {
    it("bursts three of a colour and scores them", () => {
        const start = board(["...00...."]);
        const { state: after, shot } = shoot(start, aim(start, 0, 2), seeded());
        expect(shot!.popped).toHaveLength(3);
        expect(shot!.gained).toBeGreaterThanOrEqual(30);
        expect(after.chain).toBe(1);
    });

    it("drops what no longer hangs, for double points", () => {
        const start = board(["...00....", "...1....."]);
        const { shot } = shoot(start, aim(start, 0, 2), seeded());
        expect(shot!.popped).toHaveLength(3);
        expect(shot!.fallen.map((b) => b.color)).toEqual([1]);
        expect(shot!.cleared).toBe(true);
        expect(shot!.gained).toBe(3 * 10 + 20 + 500);
    });

    it("moves a new row in after enough shots, and counts down to it", () => {
        expect(shotsLeft(board(["1"]))).toBe(6);
        const start = board(["111111111"], { current: 2, waited: rowEvery(0) - 1 });
        expect(shotsLeft(start)).toBe(1);
        const { state, shot } = shoot(start, 0, seeded());
        expect(shot!.popped).toHaveLength(0);
        expect(shot!.rowsAdded).toBe(1);
        expect(state.shift).toBe(1);
        expect(state.waited).toBe(0);
        expect(count(state)).toBeGreaterThan(10);
    });

    it("ends the round when the bubbles cross the line", () => {
        const rows = Array.from({ length: ROWS }, (_, i) => (i % 2 ? "22222222" : "111111111"));
        const { state } = shoot(board(rows, { current: 0 }), 0, seeded());
        expect(state.over).toBe(true);
        expect(shoot(state, 0).shot).toBeNull();
    });

    it("warns before that", () => {
        expect(inDanger(board(Array(ROWS - 1).fill("1")))).toBe(true);
        expect(inDanger(board(["1"]))).toBe(false);
    });
});

describe("power-ups", () => {
    const field = ["111111111", "22222222", "333333333"];

    it("are won by bursting the bubble that carries one", () => {
        const start = board(["...00...."]);
        start.rows[0][3] = { color: 0, power: "bomb" };
        const { state, shot } = shoot(start, aim(start, 0, 2), seeded());
        expect(shot!.earned).toEqual(["bomb"]);
        expect(state.powers).toEqual(["bomb"]);
    });

    it("go into the launcher and back, and keep the loaded bubble", () => {
        const state = board(field, { powers: ["bomb"], current: 1 });
        const armed = takePowerUp(state, 0);
        expect(armed.armed).toBe("bomb");
        expect(disarm(armed).powers).toEqual(["bomb"]);
        expect(swap(armed)).toBe(armed);
        expect(shoot(armed, 0, seeded()).state.current).toBe(state.current);
    });

    it("bomb clears everything nearby", () => {
        const state = board(field, { armed: "bomb" });
        const { shot } = shoot(state, 0, seeded());
        expect(shot!.popped.length).toBeGreaterThan(4);
    });

    it("bolt clears the row it hits", () => {
        const state = board(field, { armed: "bolt" });
        const { state: after, shot } = shoot(state, 0, seeded());
        expect(shot!.popped.every((b) => b.color === 3)).toBe(true);
        expect(shot!.popped).toHaveLength(9);
        expect(count(after)).toBe(17);
    });

    it("vortex takes every bubble of the colour it hits", () => {
        const state = board(["333111111", "22222222", "333333333"], { armed: "vortex" });
        const { shot } = shoot(state, 0, seeded());
        expect(shot!.popped).toHaveLength(12);
    });

    it("rainbow matches whatever it touches", () => {
        const start = board(["...55...."], { armed: "rainbow" });
        const { shot } = shoot(start, aim(start, 0, 2), seeded());
        expect(shot!.popped).toHaveLength(3);
    });

    it("telescope works at once and wears off", () => {
        const state = takePowerUp(board(field, { powers: ["scope"] }), 0);
        expect(state.scope).toBe(3);
        expect(shoot(state, 0, seeded()).state.scope).toBe(2);
    });
});

describe("over time", () => {
    it("brings more colours and moves the ceiling more often", () => {
        expect([colorCount(0), colorCount(3000)]).toEqual([5, 6]);
        expect([rowEvery(0), rowEvery(30), rowEvery(60), rowEvery(200)]).toEqual([6, 5, 4, 3]);
    });

    it("plays many random shots without breaking", () => {
        const random = seeded(7);
        let state = newGame(random);
        for (let i = 0; i < 600 && !state.over; i++) {
            state = takePowerUp(state, 0);
            state = shoot(state, (random() - 0.5) * 2.6, random).state;
            expect(state.rows.length).toBeLessThanOrEqual(ROWS + 1);
        }
        expect(state.over).toBe(true);
    });
});
