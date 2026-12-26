// "Unter dem Hammer": the Host puts up one item after another, Players bid for it with play money.
// What an item is really worth is told only at the end; money left plus the worth of the goods wins.
// All rules as pure functions.
import { z } from "zod";

export const MAX_PLAYERS = 8;
export const MAX_MONEY = 10_000_000;
export const DEFAULT_SETTINGS = { startMoney: 1000, seconds: 9, step: 1, repeat: false };

export type Settings = typeof DEFAULT_SETTINGS;
export type Player = { id: string; name: string; token: string; money: number; out: boolean };
export type Item = {
    id: string;
    title: string;
    description: string;
    picture: string;
    stars: number;
    ratings: number;
    value: number;
    source: string;
};
export type Bid = { playerId: string; amount: number };
export type Lot = Item & {
    number: number;
    bids: Bid[];
    // The countdown starts with the first bid; null before that and while paused.
    endsAt: number | null;
    // What was left of the countdown when the Host paused.
    pausedLeft: number | null;
    status: "open" | "sold" | "unsold";
};
export type Sale = Item & { number: number; playerId: string; price: number };
export type HammerState = {
    settings: Settings;
    players: Player[];
    lot: Lot | null;
    lots: number;
    sold: Sale[];
    // Set once the evening is being settled: how many goods have been uncovered.
    reveal: { shown: number } | null;
};

export const settingsSchema = z.object({
    startMoney: z.number().int().min(1).max(MAX_MONEY),
    seconds: z.number().int().min(3).max(120),
    step: z.number().int().min(1).max(100_000),
    repeat: z.boolean(),
});
const number = z.number().int().min(1);
export const hostActionSchema = z.discriminatedUnion("type", [
    // number: the lot to open, so that a double tap opens one.
    z.object({ type: z.literal("call"), number, itemId: z.string().uuid() }),
    z.object({ type: z.literal("hammer"), number }),
    z.object({ type: z.literal("cancel"), number }),
    z.object({ type: z.literal("pause"), paused: z.boolean() }),
    z.object({ type: z.literal("undo"), number }),
    // shown: how many goods are uncovered afterwards, so that a double tap uncovers one.
    z.object({ type: z.literal("reveal"), shown: z.number().int().min(0) }),
    z.object({ type: z.literal("resume") }),
    z.object({ type: z.literal("adjust"), playerId: z.string(), money: z.number().int().min(0).max(MAX_MONEY) }),
    z.object({ type: z.literal("set-out"), playerId: z.string(), out: z.boolean() }),
    z.object({ type: z.literal("settings"), settings: settingsSchema }),
]);
export const playerActionSchema = z.discriminatedUnion("type", [
    z.object({ type: z.literal("join"), name: z.string().trim().min(1).max(30) }),
    // amount: the whole bid, not the raise, so that a double tap bids once.
    z.object({ type: z.literal("bid"), number, amount: z.number().int().min(1).max(MAX_MONEY) }),
]);
export type HostAction = z.infer<typeof hostActionSchema>;
export type PlayerAction = z.infer<typeof playerActionSchema>;

export class HammerRuleError extends Error {}

export const createHammerState = (settings: Partial<Settings> = {}): HammerState => ({
    settings: { ...DEFAULT_SETTINGS, ...settings },
    players: [],
    lot: null,
    lots: 0,
    sold: [],
    reveal: null,
});

export const highBid = (lot: Lot): Bid | null => lot.bids.at(-1) ?? null;
export const minimumBid = (state: HammerState) => {
    const high = state.lot && highBid(state.lot);
    return high ? high.amount + state.settings.step : state.settings.step;
};

// The leading bid wins the lot; without one, nobody pays and the lot is over.
function close(state: HammerState): HammerState {
    const lot = state.lot!;
    const high = highBid(lot);
    if (!high) return { ...state, lot: { ...lot, status: "unsold", endsAt: null, pausedLeft: null } };
    const { id, title, description, picture, stars, ratings, value, source, number, bids } = lot;
    const item = { id, title, description, picture, stars, ratings, value, source, number };
    return {
        ...state,
        players: state.players.map((p) =>
            p.id === high.playerId ? { ...p, money: Math.max(0, p.money - high.amount) } : p,
        ),
        lot: { ...item, bids, endsAt: null, pausedLeft: null, status: "sold" },
        sold: [...state.sold, { ...item, playerId: high.playerId, price: high.amount }],
    };
}

// What happens by time passing: the hammer falls.
export function settle(state: HammerState, now: number): HammerState {
    const lot = state.lot;
    return lot?.status === "open" && lot.endsAt !== null && now >= lot.endsAt ? close(state) : state;
}

// Bids of somebody who left, or who can no longer pay them, stop counting.
function dropBids(state: HammerState, playerId: string, above: number, now: number): HammerState {
    const lot = state.lot;
    if (lot?.status !== "open") return state;
    const bids = lot.bids.filter((bid) => bid.playerId !== playerId || bid.amount <= above);
    if (bids.length === lot.bids.length) return state;
    const running = lot.pausedLeft === null;
    // Whoever leads now gets the full countdown again.
    const endsAt = bids.length && running ? now + state.settings.seconds * 1000 : null;
    const pausedLeft = running ? null : bids.length ? state.settings.seconds * 1000 : 0;
    return { ...state, lot: { ...lot, bids, endsAt, pausedLeft } };
}

export function applyHostAction(before: HammerState, action: HostAction, now: number, item?: Item): HammerState {
    const state = settle(before, now);
    const lot = state.lot;
    const open = lot?.status === "open" ? lot : null;
    switch (action.type) {
        case "call": {
            if (action.number !== state.lots + 1) return state;
            if (open) throw new HammerRuleError("Erst den laufenden Gegenstand abschließen.");
            if (!item || state.sold.some((sale) => sale.id === item.id))
                throw new HammerRuleError("Dieser Gegenstand steht nicht mehr zur Verfügung.");
            return {
                ...state,
                reveal: null,
                lots: action.number,
                lot: { ...item, number: action.number, bids: [], endsAt: null, pausedLeft: null, status: "open" },
            };
        }
        case "hammer":
            return open?.number === action.number ? close(state) : state;
        case "cancel":
            return open?.number === action.number ? { ...state, lot: null, lots: state.lots - 1 } : state;
        case "pause": {
            if (!open) return state;
            if (action.paused) {
                if (open.pausedLeft !== null) return state;
                const left = open.endsAt === null ? 0 : open.endsAt - now;
                return { ...state, lot: { ...open, endsAt: null, pausedLeft: left } };
            }
            if (open.pausedLeft === null) return state;
            const endsAt = open.bids.length ? now + Math.max(3000, open.pausedLeft) : null;
            return { ...state, lot: { ...open, endsAt, pausedLeft: null } };
        }
        case "undo": {
            const sale = state.sold.at(-1);
            if (open || !sale || sale.number !== action.number) return state;
            return {
                ...state,
                players: state.players.map((p) => (p.id === sale.playerId ? { ...p, money: p.money + sale.price } : p)),
                sold: state.sold.slice(0, -1),
                lot: lot?.number === sale.number ? null : lot,
                reveal: null,
            };
        }
        case "reveal": {
            // Settling ends a lot that is still running: nobody pays for it.
            const cleared = open ? { ...state, lot: null, lots: state.lots - 1 } : { ...state, lot: null };
            return { ...cleared, reveal: { shown: Math.min(action.shown, state.sold.length) } };
        }
        case "resume":
            return state.reveal ? { ...state, reveal: null } : state;
        case "adjust": {
            const next = {
                ...state,
                players: state.players.map((p) => (p.id === action.playerId ? { ...p, money: action.money } : p)),
            };
            return dropBids(next, action.playerId, action.money, now);
        }
        case "set-out": {
            const next = {
                ...state,
                players: state.players.map((p) => (p.id === action.playerId ? { ...p, out: action.out } : p)),
            };
            return action.out ? dropBids(next, action.playerId, 0, now) : next;
        }
        case "settings": {
            // A new start money moves everybody by the difference, whatever they have spent.
            const more = action.settings.startMoney - state.settings.startMoney;
            return {
                ...state,
                settings: action.settings,
                players: more
                    ? state.players.map((p) => ({ ...p, money: Math.max(0, p.money + more) }))
                    : state.players,
            };
        }
    }
}

export function applyPlayerAction(
    before: HammerState,
    token: string,
    action: PlayerAction,
    now: number,
    newId: () => string,
): HammerState {
    const state = settle(before, now);
    const player = state.players.find((item) => item.token === token);
    if (action.type === "join") {
        if (player) return state;
        // A new phone with the same name takes over the seat, money and goods included.
        const same = state.players.find((item) => item.name.toLowerCase() === action.name.toLowerCase());
        if (same) return { ...state, players: state.players.map((p) => (p === same ? { ...p, token } : p)) };
        if (state.players.length >= MAX_PLAYERS) throw new HammerRuleError("Das Spiel ist voll.");
        const money = state.settings.startMoney;
        return { ...state, players: [...state.players, { id: newId(), name: action.name, token, money, out: false }] };
    }
    const lot = state.lot;
    if (!player || player.out || lot?.status !== "open" || lot.number !== action.number) return state;
    if (lot.pausedLeft !== null || highBid(lot)?.playerId === player.id) return state;
    if (action.amount < minimumBid(state) || action.amount > player.money) return state;
    return {
        ...state,
        lot: {
            ...lot,
            bids: [...lot.bids, { playerId: player.id, amount: action.amount }],
            endsAt: now + state.settings.seconds * 1000,
        },
    };
}

const nameOf = (state: HammerState, id: string | undefined) => state.players.find((p) => p.id === id)?.name ?? null;

// Money left plus the worth of what has been uncovered, best first.
export function ranking(state: { players: Omit<Player, "token">[]; sold: Sale[] }, shown = state.sold.length) {
    const uncovered = state.sold.slice(0, shown);
    return state.players
        .filter((p) => !p.out)
        .map(({ id, name, money }) => {
            const goods = uncovered.filter((s) => s.playerId === id).reduce((sum, s) => sum + s.value, 0);
            return { id, name, money, goods, total: money + goods };
        })
        .sort((a, b) => b.total - a.total);
}

// What everybody may see of the lot: never its worth.
function publicLot(state: HammerState) {
    const lot = state.lot;
    if (!lot) return null;
    const high = highBid(lot);
    return {
        number: lot.number,
        title: lot.title,
        description: lot.description,
        picture: lot.picture,
        stars: lot.stars,
        ratings: lot.ratings,
        price: high?.amount ?? 0,
        leader: nameOf(state, high?.playerId),
        endsAt: lot.endsAt,
        paused: lot.pausedLeft !== null,
        pausedLeft: lot.pausedLeft,
        status: lot.status,
    };
}

function publicReveal(state: HammerState) {
    if (!state.reveal) return null;
    const { shown } = state.reveal;
    const sale = shown > 0 ? state.sold[shown - 1] : null;
    const done = shown >= state.sold.length;
    return {
        shown,
        total: state.sold.length,
        sale: sale && {
            title: sale.title,
            picture: sale.picture,
            price: sale.price,
            value: sale.value,
            winner: nameOf(state, sale.playerId),
        },
        // The totals are a surprise until the last item is uncovered.
        ranking: done ? ranking(state).map(({ name, money, goods, total }) => ({ name, money, goods, total })) : null,
    };
}

export function toHammerScreen(title: string, revision: number, before: HammerState, now: number) {
    const state = settle(before, now);
    return {
        title,
        revision,
        serverNow: now,
        startMoney: state.settings.startMoney,
        seconds: state.settings.seconds,
        players: state.players.filter((p) => !p.out).map((p) => p.name),
        lots: state.lots,
        lot: publicLot(state),
        reveal: publicReveal(state),
    };
}
export type HammerScreen = ReturnType<typeof toHammerScreen>;

export function toPlayerView(revision: number, before: HammerState, token: string, now: number) {
    const state = settle(before, now);
    const player = state.players.find((item) => item.token === token);
    const lot = publicLot(state);
    const high = state.lot && highBid(state.lot);
    const shown = state.reveal?.shown ?? 0;
    const final = state.reveal && shown >= state.sold.length ? ranking(state) : null;
    const place =
        final && player ? final.findIndex((p) => p.total === final.find((f) => f.id === player.id)?.total) : -1;
    return {
        revision,
        serverNow: now,
        seconds: state.settings.seconds,
        step: state.settings.step,
        minimum: minimumBid(state),
        lot,
        settling: Boolean(state.reveal),
        place: place >= 0 ? place + 1 : null,
        you: player
            ? {
                  name: player.name,
                  money: player.money,
                  out: player.out,
                  leading: Boolean(high && high.playerId === player.id),
                  // Has bid on this lot before, so somebody else leading means outbid.
                  bidding: Boolean(state.lot?.bids.some((bid) => bid.playerId === player.id)),
                  total: final?.find((f) => f.id === player.id)?.total ?? null,
                  goods: state.sold.flatMap((sale, index) =>
                      sale.playerId === player.id
                          ? [
                                {
                                    number: sale.number,
                                    title: sale.title,
                                    picture: sale.picture,
                                    price: sale.price,
                                    value: index < shown ? sale.value : null,
                                },
                            ]
                          : [],
                  ),
              }
            : null,
    };
}
export type PlayerView = ReturnType<typeof toPlayerView>;

export function toHostView(revision: number, before: HammerState, now: number) {
    const state = settle(before, now);
    return {
        revision,
        serverNow: now,
        ...state,
        players: state.players.map(({ id, name, money, out }) => ({ id, name, money, out })),
    };
}
export type HostView = ReturnType<typeof toHostView>;
