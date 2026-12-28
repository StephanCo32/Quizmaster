import type { CSSProperties } from "react";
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
} from "@/lib/wall/game";

// Tan, white, terracotta and blue-grey: the face of a stone or wall, its side, and the letter on it.
const COLORS = [
    { face: "#d2ab82", edge: "#9c7a55", ink: "#241708" },
    { face: "#f7f5f0", edge: "#bdb9b0", ink: "#1c1c1c" },
    { face: "#b35436", edge: "#7d3620", ink: "#ffffff" },
    { face: "#7f9db3", edge: "#54708a", ink: "#0f1c26" },
];
export const SIDE_NAMES: Record<Side, string> = { n: "Oben", e: "Rechts", s: "Unten", w: "Links" };

const colorOf = (game: Game, playerId: string) => COLORS[Math.max(0, game.seats.indexOf(playerId))];
export const colorVars = (game: Game, playerId: string) => {
    const { face, edge, ink } = colorOf(game, playerId);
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

// The place of a wall: a bar on one side of a square.
function Wall({ cell, side, colors, preview }: { cell: number; side: Side; colors: CSSProperties; preview?: string }) {
    return <i className={`wall-bar ${side}${preview ? ` ${preview}` : ""}`} style={{ ...at(cell), ...colors }} />;
}

export function Board(props: {
    view: WallView;
    // Squares that can be tapped now, and the piece that has been picked up.
    targets?: number[];
    selected?: string | null;
    preview?: { to: number; side: Side | null; breakSide: Side | null };
    onSquare?: (cell: number) => void;
}) {
    const { view, targets = [], selected, preview, onSquare } = props;
    const game = view.game!;
    const players = view.players.map((p) => ({ ...p, token: "" }));
    // A territory takes its owner's colour as soon as it belongs to one alone.
    const owned = new Map<number, string>();
    for (const part of regions(players, game))
        if (part.owners.length === 1 && Object.keys(game.walls).length)
            for (const cell of part.cells) owned.set(cell, part.owners[0]);
    const moving = game.pieces.find((piece) => piece.id === selected);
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
                ];
                return (
                    <button
                        key={cell}
                        type="button"
                        className={`wall-square${target ? " target" : ""}`}
                        style={owner ? ({ "--owner": `${colorOf(game, owner).face}33` } as CSSProperties) : undefined}
                        aria-label={label.filter(Boolean).join(", ")}
                        disabled={!target}
                        onClick={() => onSquare?.(cell)}
                    >
                        {shown && (
                            <span
                                className={`wall-piece${shown.id === selected ? " selected" : ""}`}
                                style={colorVars(game, shown.owner)}
                            >
                                {nameOf(view, shown.owner).slice(0, 1).toUpperCase()}
                            </span>
                        )}
                    </button>
                );
            })}
            {Object.entries(game.walls).map(([key, owner]) => {
                if (key === broken) return null;
                const [a, b] = key.split("-").map(Number);
                const side = SIDES.find((s) => neighbour(a, s) === b)!;
                return <Wall key={key} cell={a} side={side} colors={colorVars(game, owner)} />;
            })}
            {preview?.side && view.you && (
                <Wall cell={preview.to} side={preview.side} colors={colorVars(game, view.you)} preview="planned" />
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
                        <span className="wall-dot" style={colorVars(game, id)} aria-hidden="true" />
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
