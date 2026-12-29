// Tiefenblubb, the bubble shooter: all rules as pure functions. The browser keeps the only copy.
export const WIDTH = 390;
export const HEIGHT = 610;
export const RADIUS = 21.5;
const ROW = RADIUS * 1.76;
const LEFT = 1.5;
const TOP = 10;
export const SHOOTER = { x: WIDTH / 2, y: 524 };
export const LINE = 478;
// A bubble in a row past this one has crossed the line.
export const ROWS = 12;
export const MAX_ANGLE = (80 * Math.PI) / 180;
const MAX_POWERS = 3;
const SCOPE_SHOTS = 3;
const START_ROWS = 6;

export const POWERS = {
    bomb: { name: "Bombe", what: "Sprengt alles im Umkreis" },
    rainbow: { name: "Regenbogen", what: "Passt zu jeder Farbe" },
    bolt: { name: "Blitz", what: "Räumt eine Reihe" },
    vortex: { name: "Farbsauger", what: "Holt eine ganze Farbe" },
    scope: { name: "Fernrohr", what: "Zeigt drei Schüsse den ganzen Weg" },
} as const;
export type Power = keyof typeof POWERS;
const KINDS = Object.keys(POWERS) as Power[];

export type Bubble = { color: number; power?: Power };
export type Cell = { row: number; col: number };
export type Point = { x: number; y: number };
export type State = {
    rows: (Bubble | null)[][];
    // 1 when the top row is the indented one; it flips with every row that moves in.
    shift: number;
    current: number;
    next: number;
    powers: Power[];
    // The power-up in the launcher, shot instead of the current bubble.
    armed: Power | null;
    scope: number;
    score: number;
    chain: number;
    // Shots since the last new row.
    waited: number;
    shots: number;
    over: boolean;
};
export type Gone = Point & Bubble;
export type Shot = {
    path: Point[];
    landed: Point & Cell;
    color: number;
    power: Power | null;
    popped: Gone[];
    fallen: Gone[];
    gained: number;
    earned: Power[];
    rowsAdded: number;
    cleared: boolean;
};
type Random = () => number;

const indented = (state: Pick<State, "shift">, row: number) => (row + state.shift) % 2 === 1;
export const columns = (state: Pick<State, "shift">, row: number) => (indented(state, row) ? 8 : 9);

export function center(state: Pick<State, "shift">, { row, col }: Cell): Point {
    return {
        x: LEFT + RADIUS + col * RADIUS * 2 + (indented(state, row) ? RADIUS : 0),
        y: TOP + RADIUS + row * ROW,
    };
}

const at = (state: State, { row, col }: Cell) => state.rows[row]?.[col] ?? null;

function neighbours(state: State, { row, col }: Cell): Cell[] {
    const side = indented(state, row) ? 0 : -1;
    return [
        { row, col: col - 1 },
        { row, col: col + 1 },
        { row: row - 1, col: col + side },
        { row: row - 1, col: col + side + 1 },
        { row: row + 1, col: col + side },
        { row: row + 1, col: col + side + 1 },
    ].filter((cell) => cell.row >= 0 && cell.col >= 0 && cell.col < columns(state, cell.row));
}

export const colorCount = (score: number) => (score >= 3000 ? 6 : 5);
// Every so many shots a new row moves in, hit or miss; sooner the longer the round lasts.
export const rowEvery = (shots: number) => (shots < 20 ? 6 : shots < 50 ? 5 : shots < 90 ? 4 : 3);
export const shotsLeft = (state: State) => Math.max(1, rowEvery(state.shots) - state.waited);
const multiplier = (chain: number) => Math.min(5, Math.max(1, chain));

const pick = <T>(list: T[], random: Random) => list[Math.floor(random() * list.length)];

function newRow(state: State, random: Random): (Bubble | null)[] {
    const colors = [...Array(colorCount(state.score)).keys()];
    const row: Bubble[] = [];
    for (let col = 0; col < columns(state, 0); col++) {
        // Neighbours often share a colour, so there is something to burst.
        const color = col > 0 && random() < 0.45 ? row[col - 1].color : pick(colors, random);
        row.push({ color });
    }
    if (random() < 0.35) pick(row, random).power = pick(KINDS, random);
    return row;
}

function pushRow(state: State, random: Random) {
    state.shift = 1 - state.shift;
    state.rows.unshift([]);
    state.rows[0] = newRow(state, random);
}

// Only colours that are still on the board come into the launcher.
function loadColor(state: State, random: Random) {
    const present = [...new Set(state.rows.flatMap((row) => row.flatMap((bubble) => (bubble ? [bubble.color] : []))))];
    return pick(present.length ? present.sort() : [0, 1, 2, 3, 4], random);
}

const present = (state: State, color: number) => state.rows.some((row) => row.some((b) => b?.color === color));

export function newGame(random: Random = Math.random): State {
    const state: State = {
        rows: [],
        shift: 0,
        current: 0,
        next: 0,
        powers: [],
        armed: null,
        scope: 0,
        score: 0,
        chain: 0,
        waited: 0,
        shots: 0,
        over: false,
    };
    for (let i = 0; i < START_ROWS; i++) pushRow(state, random);
    state.current = loadColor(state, random);
    state.next = loadColor(state, random);
    return state;
}

export const clampAngle = (angle: number) => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle));

// The angle from straight up towards a point; null for a point beside or below the launcher.
export function angleTo(point: Point): number | null {
    const up = SHOOTER.y - point.y;
    return up < 8 ? null : clampAngle(Math.atan2(point.x - SHOOTER.x, up));
}

// The way of a bubble shot at this angle: its corners, where it stops, and what it ran into.
export function trace(state: State, angle: number) {
    const step = 2;
    let dx = Math.sin(clampAngle(angle)) * step;
    const dy = -Math.cos(clampAngle(angle)) * step;
    let { x, y } = SHOOTER;
    const path: Point[] = [{ x, y }];
    const bubbles = state.rows.flatMap((row, r) =>
        row.flatMap((bubble, c) => (bubble ? [{ row: r, col: c, ...center(state, { row: r, col: c }) }] : [])),
    );
    let hit: Cell | null = null;
    for (;;) {
        x += dx;
        y += dy;
        if (x < RADIUS || x > WIDTH - RADIUS) {
            x = x < RADIUS ? 2 * RADIUS - x : 2 * (WIDTH - RADIUS) - x;
            dx = -dx;
            path.push({ x, y });
        }
        const touched = bubbles.find((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < (RADIUS * 1.72) ** 2);
        if (touched) {
            hit = { row: touched.row, col: touched.col };
            break;
        }
        if (y <= TOP + RADIUS) break;
    }
    // The free place nearest to where it stopped that hangs on something.
    let cell: Cell = { row: 0, col: 0 };
    let best = Infinity;
    for (let row = 0; row <= Math.min(ROWS, state.rows.length); row++)
        for (let col = 0; col < columns(state, row); col++) {
            const spot = { row, col };
            if (at(state, spot) || (row > 0 && !neighbours(state, spot).some((n) => at(state, n)))) continue;
            const c = center(state, spot);
            const distance = (c.x - x) ** 2 + (c.y - y) ** 2;
            if (distance < best) [cell, best] = [spot, distance];
        }
    const end = center(state, cell);
    path.push(end);
    return { path, cell, end, hit };
}

// All bubbles of one colour that touch `start`, itself included.
function group(state: State, start: Cell, color: number): Cell[] {
    const seen = new Set([`${start.row}:${start.col}`]);
    const found = [start];
    for (let i = 0; i < found.length; i++)
        for (const cell of neighbours(state, found[i])) {
            const key = `${cell.row}:${cell.col}`;
            if (seen.has(key) || at(state, cell)?.color !== color) continue;
            seen.add(key);
            found.push(cell);
        }
    return found;
}

function take(state: State, cells: Cell[]): Gone[] {
    return cells.flatMap((cell) => {
        const bubble = at(state, cell);
        if (!bubble) return [];
        state.rows[cell.row][cell.col] = null;
        return [{ ...bubble, ...center(state, cell) }];
    });
}

// Whatever no longer hangs on the ceiling comes down.
function loose(state: State): Cell[] {
    const held = new Set<string>();
    const queue: Cell[] = (state.rows[0] ?? []).flatMap((bubble, col) => (bubble ? [{ row: 0, col }] : []));
    for (const cell of queue) held.add(`${cell.row}:${cell.col}`);
    for (let i = 0; i < queue.length; i++)
        for (const cell of neighbours(state, queue[i])) {
            const key = `${cell.row}:${cell.col}`;
            if (held.has(key) || !at(state, cell)) continue;
            held.add(key);
            queue.push(cell);
        }
    return state.rows.flatMap((row, r) =>
        row.flatMap((bubble, c) => (bubble && !held.has(`${r}:${c}`) ? [{ row: r, col: c }] : [])),
    );
}

const all = (state: State) =>
    state.rows.flatMap((row, r) => row.flatMap((bubble, c) => (bubble ? [{ row: r, col: c }] : [])));

export function shoot(state: State, angle: number, random: Random = Math.random): { state: State; shot: Shot | null } {
    if (state.over) return { state, shot: null };
    const next: State = { ...state, rows: state.rows.map((row) => [...row]), powers: [...state.powers] };
    const { path, cell, end, hit } = trace(state, angle);
    const power = state.armed;
    const color = state.current;
    while (next.rows.length <= cell.row) next.rows.push([]);

    let popped: Gone[] = [];
    if (power === "bomb") {
        const reach = (RADIUS * 4 + 1) ** 2;
        popped = take(
            next,
            all(next).filter((other) => {
                const c = center(next, other);
                return (c.x - end.x) ** 2 + (c.y - end.y) ** 2 <= reach;
            }),
        );
    } else if (power === "bolt") {
        if (hit)
            popped = take(
                next,
                all(next).filter((other) => other.row === hit.row),
            );
    } else if (power === "vortex") {
        const target = hit && at(next, hit)?.color;
        if (target !== null && target !== undefined)
            popped = take(
                next,
                all(next).filter((other) => at(next, other)!.color === target),
            );
    } else if (power === "rainbow") {
        const around = [...new Set(neighbours(next, cell).flatMap((n) => at(next, n)?.color ?? []))];
        const cells = new Map<string, Cell>();
        for (const colour of around) {
            const found = group(next, cell, colour);
            if (found.length >= 3) for (const member of found) cells.set(`${member.row}:${member.col}`, member);
        }
        next.rows[cell.row][cell.col] = { color: around[0] ?? color };
        popped = take(next, [...cells.values()]);
    } else {
        next.rows[cell.row][cell.col] = { color };
        const found = group(next, cell, color);
        if (found.length >= 3) popped = take(next, found);
    }

    const fallen = popped.length ? take(next, loose(next)) : [];
    next.shots += 1;
    next.chain = popped.length ? state.chain + 1 : 0;
    next.waited = state.waited + 1;
    let gained = (popped.length * 10 + fallen.length * 20) * multiplier(next.chain);

    const earned: Power[] = [];
    for (const bubble of [...popped, ...fallen])
        if (bubble.power && next.powers.length < MAX_POWERS) {
            next.powers.push(bubble.power);
            earned.push(bubble.power);
        }

    next.armed = null;
    if (!power) {
        next.current = next.next;
        next.next = -1;
    }
    if (state.scope > 0) next.scope = state.scope - 1;

    let rowsAdded = 0;
    const empty = !all(next).length;
    if (empty) {
        gained += 500;
        next.rows = [];
        next.waited = 0;
    }
    next.score += gained;
    if (empty) {
        for (; rowsAdded < START_ROWS; rowsAdded++) pushRow(next, random);
    } else if (next.waited >= rowEvery(next.shots)) {
        pushRow(next, random);
        next.waited = 0;
        rowsAdded = 1;
    }
    // Trailing empty rows are dropped.
    while (next.rows.length && !next.rows[next.rows.length - 1].some(Boolean)) next.rows.pop();
    next.over = next.rows.length > ROWS;

    if (next.next < 0 || !present(next, next.next)) next.next = loadColor(next, random);
    if (!present(next, next.current)) next.current = loadColor(next, random);

    return {
        state: next,
        shot: {
            path,
            landed: { ...cell, ...end },
            color,
            power,
            popped,
            fallen,
            gained,
            earned,
            rowsAdded,
            cleared: empty,
        },
    };
}

export const swap = (state: State): State =>
    state.over || state.armed ? state : { ...state, current: state.next, next: state.current };

// Puts a power-up into the launcher, or back. The telescope works at once.
export function takePowerUp(state: State, index: number): State {
    const power = state.powers[index];
    if (state.over || !power) return state;
    const powers = state.powers.filter((_, i) => i !== index);
    if (power === "scope") return { ...state, powers, scope: state.scope + SCOPE_SHOTS };
    if (state.armed) powers.splice(index, 0, state.armed);
    return { ...state, powers, armed: power };
}

export function disarm(state: State): State {
    return state.armed ? { ...state, armed: null, powers: [...state.powers, state.armed] } : state;
}

// How close the lowest bubble is to the line: true when one more row ends the round.
export const inDanger = (state: State) => state.rows.length >= ROWS - 1;
