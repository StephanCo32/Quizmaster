import { activeSeats, edgeKey, neighbour, SIDES, SIZE, type Game, type Player, type PlayerAction } from "./game";

// The board of the computer player: the same rules as in `game.ts`, as bit masks that are changed in place,
// so that it can look at hundreds of thousands of positions. `engine.test.ts` compares the two.
// A set of squares is two numbers: `lo` holds the first four rows, `hi` the other three.
const CELLS = SIZE * SIZE;
const LOW = 28;
const LO_ALL = (1 << LOW) - 1;
const HI_ALL = (1 << (CELLS - LOW)) - 1;
const MAX_MOVES = 1024;
const loBit = (cell: number) => (cell < LOW ? 1 << cell : 0);
const hiBit = (cell: number) => (cell < LOW ? 0 : 1 << (cell - LOW));

function count(bits: number) {
    bits -= (bits >>> 1) & 0x55555555;
    bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
    return (((bits + (bits >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}

// What a finished game is worth at least to whoever has won it; no judgement of a running game comes near.
const WON = 1000;

// How a running game is judged, found by letting variants play each other. A square reached first counts 1;
// one that is already walled in a little less, because closing a territory early gives away what is still open.
// Every square a piece can go to counts as well, up to a limit.
const WALLED_IN = -0.2;
const ROOM = 0.4;
const ROOM_MAX = 7;

// A move is one number: square, side of the new wall, piece, and the side torn down before (4 = none).
const encode = (to: number, side: number, piece: number, breakSide: number) =>
    to | (side << 6) | (piece << 8) | (breakSide << 13);
const PASS = -1;

export class Board {
    // Open ways: bit `c` of `e` is the way from square `c` to the east, of `s` to the south.
    private eLo = 0;
    private eHi = 0;
    private sLo = 0;
    private sHi = 0;
    private readonly pieceAt: number[];
    private readonly pieceOwner: number[];
    private readonly pieceIds: string[];
    private readonly seats: string[];
    private readonly lo: number[];
    private readonly hi: number[];
    // Pieces of somebody who has left only stand in the way.
    private deadLo = 0;
    private deadHi = 0;
    private readonly breaks: number[];
    private readonly queue: number[];
    private placed = 0;
    private readonly number: number;
    turn: number;
    over: boolean;
    // Result of `grow`, `spread` and `reachOf`.
    private gLo = 0;
    private gHi = 0;

    constructor(game: Game, players: Player[]) {
        this.seats = activeSeats(players, game);
        const seatOf = (id: string) => this.seats.indexOf(id);
        this.lo = this.seats.map(() => 0);
        this.hi = this.seats.map(() => 0);
        this.pieceAt = game.pieces.map((p) => p.at);
        this.pieceOwner = game.pieces.map((p) => seatOf(p.owner));
        this.pieceIds = game.pieces.map((p) => p.id);
        game.pieces.forEach((p, i) => {
            const owner = this.pieceOwner[i];
            if (owner < 0) {
                this.deadLo |= loBit(p.at);
                this.deadHi |= hiBit(p.at);
            } else {
                this.lo[owner] |= loBit(p.at);
                this.hi[owner] |= hiBit(p.at);
            }
        });
        for (let cell = 0; cell < CELLS; cell++) {
            const open = (side: "e" | "s") => {
                const next = neighbour(cell, side);
                return next !== null && !game.walls[edgeKey(cell, next)];
            };
            if (open("e")) this.flip(cell, 1);
            if (open("s")) this.flip(cell, 2);
        }
        this.breaks = this.seats.map((id) => game.breakers.filter((b) => b === id).length);
        this.queue = game.queue.map(seatOf).filter((seat) => seat >= 0);
        this.turn = seatOf(game.turn.playerId);
        this.over = game.phase === "over";
        this.number = game.turn.number;
    }

    get placing() {
        return this.placed < this.queue.length;
    }

    // Opens or closes the way on one side (n, e, s, w) of a square.
    private flip(cell: number, side: number) {
        if (side === 3) cell -= 1;
        if (side === 0) cell -= SIZE;
        if (side & 1) {
            this.eLo ^= loBit(cell);
            this.eHi ^= hiBit(cell);
        } else {
            this.sLo ^= loBit(cell);
            this.sHi ^= hiBit(cell);
        }
    }

    // The sides of a square that are open, as four bits.
    private openAt(cell: number) {
        const lo = loBit(cell);
        const hi = hiBit(cell);
        let sides = 0;
        if ((lo & this.eLo) | (hi & this.eHi)) sides |= 2;
        if ((lo & this.sLo) | (hi & this.sHi)) sides |= 4;
        if (((lo >>> 1) & this.eLo) | ((hi >>> 1) & this.eHi)) sides |= 8;
        if (((lo >>> 7) & this.sLo) | ((hi >>> 7) & this.sHi) | ((hi << 21) & this.sLo)) sides |= 1;
        return sides;
    }

    // The squares and everything one step away from them.
    private grow(lo: number, hi: number) {
        const { eLo, eHi, sLo, sHi } = this;
        this.gLo =
            (lo |
                ((lo & eLo) << 1) |
                ((lo >>> 1) & eLo) |
                ((lo & sLo) << 7) |
                ((lo >>> 7) & sLo) |
                ((hi << 21) & sLo)) &
            LO_ALL;
        this.gHi =
            hi | ((hi & eHi) << 1) | ((hi >>> 1) & eHi) | ((hi & sHi) << 7) | ((hi >>> 7) & sHi) | ((lo & sLo) >>> 21);
    }

    // Everything that is not cut off from these squares by walls.
    private spread(lo: number, hi: number) {
        for (;;) {
            this.grow(lo, hi);
            if (this.gLo === lo && this.gHi === hi) return;
            lo = this.gLo;
            hi = this.gHi;
        }
    }

    // Where a piece can stand after at most two steps.
    private reachOf(cell: number, freeLo: number, freeHi: number) {
        const lo = loBit(cell);
        const hi = hiBit(cell);
        this.grow(lo, hi);
        this.grow((this.gLo & freeLo) | lo, (this.gHi & freeHi) | hi);
        this.gLo = (this.gLo & freeLo) | lo;
        this.gHi = (this.gHi & freeHi) | hi;
    }

    private taken(): [number, number] {
        let lo = this.deadLo;
        let hi = this.deadHi;
        for (let seat = 0; seat < this.lo.length; seat++) {
            lo |= this.lo[seat];
            hi |= this.hi[seat];
        }
        return [lo, hi];
    }

    // Writes every move of the player on turn into `into` and returns how many there are.
    moves(into: Int32Array): number {
        let n = 0;
        const [lo, hi] = this.taken();
        if (this.placing) {
            for (let cell = 0; cell < CELLS; cell++)
                if (!((lo & loBit(cell)) | (hi & hiBit(cell)))) into[n++] = encode(cell, 0, 0, 4);
            return n;
        }
        for (let piece = 0; piece < this.pieceAt.length; piece++) {
            if (this.pieceOwner[piece] !== this.turn) continue;
            const from = this.pieceAt[piece];
            n = this.movesOf(piece, 4, ~lo, ~hi, into, n);
            if (!this.breaks[this.turn]) continue;
            const walled = ~this.openAt(from);
            for (let side = 0; side < 4; side++) {
                if (!(walled & (1 << side)) || neighbour(from, SIDES[side]) === null) continue;
                this.flip(from, side);
                n = this.movesOf(piece, side, ~lo, ~hi, into, n);
                this.flip(from, side);
            }
        }
        if (!n) into[n++] = PASS;
        return n;
    }

    private movesOf(piece: number, breakSide: number, freeLo: number, freeHi: number, into: Int32Array, n: number) {
        this.reachOf(this.pieceAt[piece], freeLo, freeHi);
        for (const low of [true, false])
            for (let rest = low ? this.gLo : this.gHi; rest; rest &= rest - 1) {
                const to = 31 - Math.clz32(rest & -rest) + (low ? 0 : LOW);
                const open = this.openAt(to);
                for (let side = 0; side < 4; side++)
                    if (open & (1 << side) && n < MAX_MOVES) into[n++] = encode(to, side, piece, breakSide);
            }
        return n;
    }

    private put(piece: number, to: number) {
        const from = this.pieceAt[piece];
        const owner = this.pieceOwner[piece];
        this.lo[owner] ^= loBit(from) ^ loBit(to);
        this.hi[owner] ^= hiBit(from) ^ hiBit(to);
        this.pieceAt[piece] = to;
    }

    // Plays a move, lets `look` see the position and takes the move back.
    with<T>(move: number, look: () => T): T {
        const { eLo, eHi, sLo, sHi, turn, placed, over } = this;
        const to = move & 63;
        const piece = (move >> 8) & 31;
        const breakSide = move >> 13;
        const from = move !== PASS && !this.placing ? this.pieceAt[piece] : -1;
        if (from >= 0) {
            if (breakSide < 4) {
                this.flip(from, breakSide);
                this.breaks[turn]--;
            }
            this.put(piece, to);
            this.flip(to, (move >> 6) & 3);
        } else if (move !== PASS) {
            this.pieceAt.push(to);
            this.pieceOwner.push(turn);
            this.lo[turn] |= loBit(to);
            this.hi[turn] |= hiBit(to);
            this.placed++;
        }
        this.advance(placed);
        const result = look();
        if (from >= 0) {
            this.put(piece, from);
            if (breakSide < 4) this.breaks[turn]++;
        } else if (move !== PASS) {
            this.pieceAt.pop();
            this.pieceOwner.pop();
            this.lo[turn] ^= loBit(to);
            this.hi[turn] ^= hiBit(to);
        }
        this.eLo = eLo;
        this.eHi = eHi;
        this.sLo = sLo;
        this.sHi = sHi;
        this.turn = turn;
        this.placed = placed;
        this.over = over;
        return result;
    }

    private advance(placedBefore: number) {
        if (this.placing) {
            this.turn = this.queue[this.placed];
            return;
        }
        if (this.separated()) {
            this.over = true;
            return;
        }
        const start = this.placed > placedBefore ? 0 : this.turn + 1;
        for (let step = 0; step < this.seats.length; step++) {
            const seat = (start + step) % this.seats.length;
            if (!this.canAct(seat)) continue;
            this.turn = seat;
            return;
        }
        this.over = true;
    }

    private canAct(seat: number) {
        for (let piece = 0; piece < this.pieceAt.length; piece++) {
            if (this.pieceOwner[piece] !== seat) continue;
            // A piece may stay where it is, so one open side is enough; without one, a wall can be torn down.
            if (this.breaks[seat] || this.openAt(this.pieceAt[piece])) return true;
        }
        return false;
    }

    private separated() {
        for (let seat = 0; seat < this.seats.length - 1; seat++) {
            this.spread(this.lo[seat], this.hi[seat]);
            for (let other = seat + 1; other < this.seats.length; other++)
                if ((this.gLo & this.lo[other]) | (this.gHi & this.hi[other])) return false;
        }
        return true;
    }

    // How many squares a seat has walled in for itself, and the biggest of these territories.
    private territory(seat: number): { total: number; largest: number } {
        let total = 0;
        let largest = 0;
        let seenLo = 0;
        let seenHi = 0;
        for (let piece = 0; piece < this.pieceAt.length; piece++) {
            if (this.pieceOwner[piece] !== seat) continue;
            const lo = loBit(this.pieceAt[piece]);
            const hi = hiBit(this.pieceAt[piece]);
            if ((lo & seenLo) | (hi & seenHi)) continue;
            this.spread(lo, hi);
            seenLo |= this.gLo;
            seenHi |= this.gHi;
            if (this.seats.some((_, o) => o !== seat && (this.gLo & this.lo[o]) | (this.gHi & this.hi[o]))) continue;
            const size = count(this.gLo) + count(this.gHi);
            total += size;
            largest = Math.max(largest, size);
        }
        return { total, largest };
    }

    // How good the board is for one seat: squares already walled in, squares reached first, room to move.
    judge(me: number): number {
        if (this.over) {
            const own = this.territory(me);
            let best = 0;
            let largest = 0;
            for (let seat = 0; seat < this.seats.length; seat++) {
                if (seat === me) continue;
                const other = this.territory(seat);
                best = Math.max(best, other.total);
                largest = Math.max(largest, other.largest);
            }
            return (own.total - best) * 100 + (own.largest - largest) + (own.total > best ? WON : 0);
        }
        const [takenLo, takenHi] = this.taken();
        const freeLo = ~takenLo & LO_ALL;
        const freeHi = ~takenHi & HI_ALL;
        const startLo = this.lo[me];
        const startHi = this.hi[me];
        const otherLo = takenLo & ~startLo;
        const otherHi = takenHi & ~startHi;
        let mineLo = startLo;
        let mineHi = startHi;
        let theirLo = otherLo;
        let theirHi = otherHi;
        let value = count(mineLo) + count(mineHi) - count(theirLo) - count(theirHi);
        for (;;) {
            this.grow(mineLo, mineHi);
            this.grow((this.gLo & freeLo) | startLo, (this.gHi & freeHi) | startHi);
            const mLo = (this.gLo & freeLo) | startLo;
            const mHi = (this.gHi & freeHi) | startHi;
            this.grow(theirLo, theirHi);
            this.grow((this.gLo & freeLo) | otherLo, (this.gHi & freeHi) | otherHi);
            const tLo = (this.gLo & freeLo) | otherLo;
            const tHi = (this.gHi & freeHi) | otherHi;
            const newMineLo = mLo & ~mineLo;
            const newMineHi = mHi & ~mineHi;
            const newTheirLo = tLo & ~theirLo;
            const newTheirHi = tHi & ~theirHi;
            if (!(newMineLo | newMineHi | newTheirLo | newTheirHi)) break;
            value += count(newMineLo & ~tLo) + count(newMineHi & ~tHi);
            value -= count(newTheirLo & ~mLo) + count(newTheirHi & ~mHi);
            mineLo = mLo;
            mineHi = mHi;
            theirLo = tLo;
            theirHi = tHi;
        }
        for (let seat = 0; seat < this.seats.length; seat++) {
            let lo = 0;
            let hi = 0;
            for (let other = 0; other < this.seats.length; other++)
                if (other !== seat) {
                    lo |= this.lo[other];
                    hi |= this.hi[other];
                }
            this.spread(lo, hi);
            lo = this.gLo;
            hi = this.gHi;
            this.spread(this.lo[seat], this.hi[seat]);
            value += (count(this.gLo & ~lo) + count(this.gHi & ~hi)) * (seat === me ? WALLED_IN : -WALLED_IN);
        }
        for (let piece = 0; piece < this.pieceAt.length; piece++) {
            this.reachOf(this.pieceAt[piece], freeLo, freeHi);
            const room = Math.min(ROOM_MAX, count(this.gLo) + count(this.gHi) - 1);
            value += this.pieceOwner[piece] === me ? room * ROOM : -room * ROOM;
        }
        return value;
    }

    // A move in the words of `game.ts`.
    action(move: number): PlayerAction {
        const turn = this.number;
        if (move === PASS) return { type: "pass", turn };
        if (this.placing) return { type: "place", turn, cell: move & 63 };
        const breakSide = move >> 13;
        return {
            type: "move",
            turn,
            pieceId: this.pieceIds[(move >> 8) & 31],
            to: move & 63,
            side: SIDES[(move >> 6) & 3],
            breakSide: breakSide < 4 ? SIDES[breakSide] : null,
        };
    }
}

export const moveList = () => new Int32Array(MAX_MOVES);
