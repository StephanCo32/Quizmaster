import { useEffect, useState, type CSSProperties } from "react";
import {
    colOf,
    edgeKey,
    neighbour,
    regions,
    rowOf,
    SIDES,
    SIZE,
    winners,
    type Game,
    type Side,
    type WallView,
    gains,
} from "@/lib/wall/game";

// In the order of COLOR_NAMES: the face of a stone or wall, its side, and the letter on it.
const COLORS = [
    { face: "#d2ab82", edge: "#9c7a55", ink: "#241708" },
    { face: "#f7f5f0", edge: "#bdb9b0", ink: "#1c1c1c" },
    { face: "#b35436", edge: "#7d3620", ink: "#ffffff" },
    { face: "#7f9db3", edge: "#54708a", ink: "#0f1c26" },
    { face: "#6f8f52", edge: "#4a6335", ink: "#ffffff" },
    { face: "#e0b12f", edge: "#a47e14", ink: "#241a00" },
    { face: "#8a5a94", edge: "#5f3a68", ink: "#ffffff" },
    { face: "#e3a0a8", edge: "#b06b75", ink: "#2b0f14" },
];
export const SIDE_NAMES: Record<Side, string> = { n: "Oben", e: "Rechts", s: "Unten", w: "Links" };

const colorOf = (view: WallView, playerId: string) => COLORS[view.colors[playerId] ?? 0];
export const faceOf = (color: number) => COLORS[color].face;
export const colorVars = (view: WallView, playerId: string) => {
    const { face, edge, ink } = colorOf(view, playerId);
    return { "--face": face, "--edge": edge, "--ink": ink } as CSSProperties;
};
export const nameOf = (view: WallView, playerId: string) => view.players.find((p) => p.id === playerId)?.name ?? "?";
export const squareName = (cell: number) => `${"ABCDEFG"[colOf(cell)]}${rowOf(cell) + 1}`;

// What the screens say about where the game stands.
export function headline(view: WallView) {
    const game = view.game!;
    if (game.phase === "over") {
        if (game.aborted) return "Spiel abgebrochen.";
        const best = winners(
            view.players.map((p) => ({ ...p, token: "" })),
            game,
        ).map((id) => nameOf(view, id));
        return best.length === 1 ? `${best[0]} gewinnt!` : `Unentschieden: ${best.join(" & ")}`;
    }
    if (view.you === game.turn.playerId) return "Du bist dran!";
    const name = nameOf(view, game.turn.playerId);
    return game.phase === "placing" ? `${name} stellt eine Figur auf.` : `${name} ist dran.`;
}

export const clockText = (milliseconds: number) => {
    const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
};

const at = (cell: number) => ({ left: `${(colOf(cell) * 100) / SIZE}%`, top: `${(rowOf(cell) * 100) / SIZE}%` });

const sideOf = (cell: number, key: string) => {
    const [a, b] = key.split("-").map(Number);
    const other = a === cell ? b : a;
    return SIDES.find((s) => neighbour(cell, s) === other)!;
};
// A wall as seen from its first square.
const edge = (key: string) => {
    const cell = Number(key.split("-")[0]);
    return { cell, side: sideOf(cell, key) };
};

const centre = (cell: number) => [colOf(cell) * 100 + 50, rowOf(cell) * 100 + 50];

// The way the last piece went, round the corner if it had to: a dot where it started, an arrow up to it.
function Trail({ game }: { game: Game }) {
    const { from, to, pieceId, wall } = game.last!;
    // The wall was built after the piece had arrived, so it was not in the way.
    const walls = Object.fromEntries(Object.entries(game.walls).filter(([key]) => key !== wall));
    const taken = game.pieces.filter((piece) => piece.id !== pieceId).map((piece) => piece.at);
    const open = (cell: number, next: number) =>
        SIDES.some((side) => neighbour(cell, side) === next) && !walls[edgeKey(cell, next)] && !taken.includes(next);
    const corner = open(from, to)
        ? undefined
        : SIDES.map((side) => neighbour(from, side)).find((m) => m !== null && open(from, m) && open(m, to));
    const points = [from, ...(typeof corner === "number" ? [corner] : []), to].map(centre);
    // The arrow stops short of the piece.
    const [bx, by] = points[points.length - 2];
    const [x, y] = points[points.length - 1];
    const length = Math.hypot(x - bx, y - by);
    points[points.length - 1] = [x - ((x - bx) / length) * 38, y - ((y - by) / length) * 38];
    return (
        <svg className="wall-trail" viewBox={`0 0 ${SIZE * 100} ${SIZE * 100}`} aria-hidden="true">
            <marker
                id="wall-arrow"
                viewBox="0 0 10 10"
                refX="6"
                refY="5"
                markerWidth="4"
                markerHeight="4"
                orient="auto"
            >
                <path d="M0 0L10 5L0 10z" />
            </marker>
            <circle cx={points[0][0]} cy={points[0][1]} r="12" />
            <polyline points={points.join(" ")} markerEnd="url(#wall-arrow)" />
        </svg>
    );
}

// The hammer, right on the line where a wall has been torn down.
function Hammer({ edgeOf }: { edgeOf: string }) {
    const [a, b] = edgeOf.split("-").map(Number);
    const [ax, ay] = centre(a);
    const [bx, by] = centre(b);
    return (
        <span
            className="wall-hammer"
            style={{ left: `${(ax + bx) / 2 / SIZE}%`, top: `${(ay + by) / 2 / SIZE}%` }}
            aria-hidden="true"
        >
            ⚒
        </span>
    );
}

// The last turn in words, under the headline.
export function LastTurn({ view }: { view: WallView }) {
    const game = view.game;
    const last = game?.last;
    if (!game || !last) return null;
    return (
        <p className="wall-last">
            <span className="wall-dot" style={colorVars(view, last.playerId)} aria-hidden="true" />
            <span>
                {nameOf(view, last.playerId)}:{" "}
                {!last.wall
                    ? `Figur auf ${squareName(last.to)}`
                    : `${last.from === last.to ? `bleibt auf ${squareName(last.to)}` : `${squareName(last.from)} → ${squareName(last.to)}`}, Mauer ${SIDE_NAMES[sideOf(last.to, last.wall)].toLowerCase()}`}
                {last.broke && <b> · ⚒ Mauer eingerissen</b>}
            </span>
        </p>
    );
}

// The place of a wall: a bar on one side of a square.
function Wall({ cell, side, colors, mark }: { cell: number; side: Side; colors: CSSProperties; mark?: string }) {
    return <i className={`wall-bar ${side}${mark ? ` ${mark}` : ""}`} style={{ ...at(cell), ...colors }} />;
}

// How long the board shows what happened last.
const MARK_MS = 4000;

export function Board(props: {
    view: WallView;
    // Squares that can be tapped now, and the piece that has been picked up.
    targets?: number[];
    selected?: string | null;
    preview?: { to: number; side: Side | null; breakSide: Side | null };
    // Where the own next piece is about to be placed, not confirmed yet.
    ghost?: number | null;
    onSquare?: (cell: number) => void;
}) {
    const { view, targets = [], selected, preview, ghost = null, onSquare } = props;
    const game = view.game!;
    const players = view.players.map((p) => ({ ...p, token: "" }));
    // A territory takes its owner's colour as soon as it belongs to one alone.
    const owned = new Map<number, string>();
    for (const part of regions(players, game))
        if (part.owners.length === 1 && Object.keys(game.walls).length)
            for (const cell of part.cells) owned.set(cell, part.owners[0]);
    const moving = game.pieces.find((piece) => piece.id === selected);
    const turnKey = `${game.number}:${game.turn.number}:${game.phase}`;
    const [fadedKey, setFadedKey] = useState("");
    useEffect(() => {
        const timer = setTimeout(() => setFadedKey(turnKey), MARK_MS);
        return () => clearTimeout(timer);
    }, [turnKey]);
    const faded = fadedKey === turnKey;
    // While somebody is planning, the marks of the last turn would only be in the way.
    const last = selected || ghost !== null || faded ? null : game.last;
    // What the planned wall would newly give to someone, and the square that carries its count: the first
    // one without a piece on it.
    const gained = new Map<number, string>();
    const counts = new Map<number, { owner: string; count: number }>();
    if (preview?.side && selected)
        for (const { owner, cells } of gains(players, game, { ...preview, side: preview.side, pieceId: selected })) {
            for (const cell of cells) gained.set(cell, owner);
            const taken = (cell: number) =>
                cell === preview.to || game.pieces.some((p) => p.at === cell && p.id !== selected);
            counts.set(cells.find((cell) => !taken(cell)) ?? cells[0], { owner, count: cells.length });
        }
    const broken =
        preview?.breakSide && moving ? edgeKey(moving.at, neighbour(moving.at, preview.breakSide) ?? moving.at) : null;

    return (
        <div className="wall-board" role="group" aria-label="Spielfeld">
            {[...Array(SIZE * SIZE).keys()].map((cell) => {
                const piece = game.pieces.find(
                    (p) => p.at === cell && !view.players.find((q) => q.id === p.owner)?.out,
                );
                // The picked up piece is shown where it is about to go.
                const lifted = piece?.id === selected && preview && preview.to !== cell;
                const shown = preview && preview.to === cell && moving ? moving : lifted ? undefined : piece;
                const target = targets.includes(cell);
                const owner = owned.get(cell);
                const label = [
                    squareName(cell),
                    shown ? `Figur von ${nameOf(view, shown.owner)}` : "frei",
                    target ? "wählbar" : "",
                    gained.has(cell) ? `gehört dann ${nameOf(view, gained.get(cell)!)}` : "",
                ];
                const gain = gained.get(cell);
                const count = counts.get(cell);
                return (
                    <button
                        key={cell}
                        type="button"
                        className={`wall-square${target ? " target" : ""}${gain ? " gain" : ""}${last?.to === cell && last.from === cell ? " last-to" : ""}`}
                        style={
                            {
                                "--owner": owner ? `${colorOf(view, owner).face}33` : undefined,
                                "--gain": gain ? `${colorOf(view, gain).face}66` : undefined,
                            } as CSSProperties
                        }
                        aria-label={label.filter(Boolean).join(", ")}
                        disabled={!target}
                        onClick={() => onSquare?.(cell)}
                    >
                        {count && (
                            <span className="wall-gain" style={colorVars(view, count.owner)} aria-hidden="true">
                                +{count.count}
                            </span>
                        )}
                        {ghost === cell && view.you && (
                            <span className="wall-piece selected" style={colorVars(view, view.you)}>
                                {nameOf(view, view.you).slice(0, 1).toUpperCase()}
                            </span>
                        )}
                        {shown && (
                            <span
                                className={`wall-piece${shown.id === selected ? " selected" : ""}`}
                                style={colorVars(view, shown.owner)}
                            >
                                {nameOf(view, shown.owner).slice(0, 1).toUpperCase()}
                            </span>
                        )}
                    </button>
                );
            })}
            {Object.entries(game.walls).map(([key, owner]) => {
                if (key === broken) return null;
                const fresh = key === last?.wall ? "fresh" : undefined;
                return <Wall key={key} {...edge(key)} colors={colorVars(view, owner)} mark={fresh} />;
            })}
            {last?.broke && !game.walls[last.broke] && (
                <Wall key={`broke:${last.broke}`} {...edge(last.broke)} colors={{}} mark="broken" />
            )}
            {last && last.from !== last.to && <Trail game={game} />}
            {last?.broke && <Hammer edgeOf={last.broke} />}
            {preview?.side && view.you && (
                <Wall cell={preview.to} side={preview.side} colors={colorVars(view, view.you)} mark="planned" />
            )}
        </div>
    );
}

export function Standing({ view }: { view: WallView }) {
    const game = view.game!;
    const players = view.players.map((p) => ({ ...p, token: "" }));
    const parts = regions(players, game);
    return (
        <ul className="wall-standing" aria-label="Spieler">
            {game.seats.map((id) => {
                const own = Object.keys(game.walls).length
                    ? parts.filter((part) => part.owners.length === 1 && part.owners[0] === id)
                    : [];
                const total = own.reduce((sum, part) => sum + part.cells.length, 0);
                const turn = game.phase !== "over" && game.turn.playerId === id;
                return (
                    <li key={id} className={turn ? "turn" : view.players.find((p) => p.id === id)?.out ? "gone" : ""}>
                        <span className="wall-dot" style={colorVars(view, id)} aria-hidden="true" />
                        <strong>{nameOf(view, id)}</strong>
                        {game.breakers.includes(id) && (
                            <small title="So oft darf noch eine Mauer weg">
                                ⚒ {game.breakers.filter((breaker) => breaker === id).length}
                            </small>
                        )}
                        <b>{total} Felder</b>
                    </li>
                );
            })}
        </ul>
    );
}
