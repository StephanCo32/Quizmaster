"use client";

import Link from "next/link";
import { GreetingAfterGame } from "./greeting";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
    canMove,
    destinations,
    openSides,
    SIZE,
    walledSides,
    without,
    type Side,
    type WallView,
} from "@/lib/wall/game";
import { Board, clockText, colorVars, headline, LastTurn, SIDE_NAMES, Standing } from "./board";
import { useWallSounds } from "./use-sounds";
import { dropSeat } from "./seat";
import { useWall } from "./use-wall";
import { ColorPicker, useRememberedColor } from "./color-picker";
import { WaitingRoom } from "./waiting";

type Send = (action: object) => Promise<void>;
const ARROWS: Record<Side, string> = { n: "▲", e: "▶", s: "▼", w: "◀" };
// The order of the buttons: left, up, down, right.
const BUTTONS: Side[] = ["w", "n", "s", "e"];

export function WallPhone(props: {
    gameId: string;
    seat: { token: string; name: string };
    // Only a round without a Host has one.
    code?: string;
}) {
    const { gameId, seat, code } = props;
    const { view, left, send, message } = useWall({
        gameId,
        url: `/api/wall/play/${gameId}`,
        token: seat.token,
        initial: null,
        isPlayer: true,
    });

    // Somebody who came into the Lobby after the start sits down by themselves.
    const sat = useRef(false);
    useEffect(() => {
        if (!view || view.you || sat.current) return;
        sat.current = true;
        void send({ type: "join", name: seat.name });
    }, [view, send, seat.name]);

    const sound = useWallSounds(view, left);
    useRememberedColor(view, send);

    // A closed round sends everybody back to the start page.
    const router = useRouter();
    const closed = view?.closed ?? false;
    useEffect(() => {
        if (!closed || !code) return;
        dropSeat(code);
        router.replace("/");
    }, [closed, code, router]);
    // Only whoever opened the round may end it.
    const opener = Boolean(code && view?.you && view.players[0]?.id === view.you);
    const close = () => void send({ type: "close" });

    // The phone buzzes when its turn comes.
    const mine = Boolean(view?.you && view.game?.phase !== "over" && view.game?.turn.playerId === view.you);
    useEffect(() => {
        if (mine) navigator.vibrate?.(150);
    }, [mine]);

    const game = view?.game;
    if (view?.you && !game && code)
        return (
            <main className="wall-phone" lang="de">
                <header>
                    <strong>{seat.name}</strong>
                </header>
                <WaitingRoom view={view} code={code} onStart={() => void send({ type: "start" })}>
                    <ColorPicker view={view} send={send} />
                </WaitingRoom>
                {opener && (
                    <button className="wall-invite" type="button" onClick={close}>
                        Runde schließen
                    </button>
                )}
                <Link className="back-link" href={`/display/wall/${gameId}`} target="_blank">
                    Am Fernseher zeigen
                </Link>
                {message && <p role="alert">{message}</p>}
            </main>
        );
    if (!view?.you || !game) return <main className="wall-phone">{message || "Verbinden …"}</main>;

    return (
        <PhoneGame view={view} name={seat.name} left={left} sound={sound} send={send} message={message}>
            {game.phase === "over" && (
                <button
                    className="broadcast-action"
                    type="button"
                    onClick={() => void send({ type: "again", game: game.number })}
                >
                    Noch eine Runde
                </button>
            )}
            {game.phase === "over" && opener && (
                <button className="wall-invite" type="button" onClick={close}>
                    Runde schließen
                </button>
            )}
            {game.phase === "over" && code && !opener && (
                <Link className="back-link" href="/">
                    Zur Startseite
                </Link>
            )}
            <GreetingAfterGame name={seat.name} game={game.number} over={game.phase === "over"} />
        </PhoneGame>
    );
}

// The running game on a phone: its own round or against the computer.
export function PhoneGame(props: {
    view: WallView;
    name: string;
    left: number | null;
    sound: ReturnType<typeof useWallSounds>;
    send: Send;
    message?: string;
    children?: ReactNode;
}) {
    const { view, name, left, sound, send, message, children } = props;
    const game = view.game!;
    const mine = game.phase !== "over" && game.turn.playerId === view.you;
    const playing = game.seats.includes(view.you!);
    return (
        <main className="wall-phone" lang="de">
            <header>
                <strong>
                    {playing && <span className="wall-dot" style={colorVars(view, view.you!)} aria-hidden="true" />}
                    {name}
                </strong>
                <button
                    className="wall-sound"
                    type="button"
                    aria-pressed={sound.effects.enabled}
                    onClick={sound.effects.toggle}
                >
                    {sound.effects.enabled ? "Ton an" : "Ton aus"}
                </button>
                <button
                    className="wall-sound"
                    type="button"
                    aria-pressed={sound.music.enabled}
                    onClick={sound.music.toggle}
                >
                    {sound.music.enabled ? "Musik an" : "Musik aus"}
                </button>
                {left !== null && <span className="wall-clock">{clockText(left)}</span>}
            </header>
            <p className="wall-says" role="status">
                {headline(view)}
            </p>
            <LastTurn view={view} />
            {!playing && <p>Diese Runde schaust du zu. In der nächsten bist du dabei.</p>}
            {playing && game.phase === "over" && <ColorPicker view={view} send={send} />}
            {mine ? (
                <Turn key={game.turn.number} view={view} send={send} />
            ) : (
                <>
                    <Board view={view} />
                    <Standing view={view} />
                </>
            )}
            {children}
            {message && <p role="alert">{message}</p>}
        </main>
    );
}

// Tap a piece, tap where it goes, pick the side for the wall. Nothing counts before the last button.
function Turn({ view, send }: { view: WallView; send: Send }) {
    const game = view.game!;
    const you = view.you!;
    const turn = game.turn.number;
    const [pieceId, setPieceId] = useState<string | null>(null);
    const [to, setTo] = useState<number | null>(null);
    const [side, setSide] = useState<Side | null>(null);
    const [breaking, setBreaking] = useState(false);
    const [breakSide, setBreakSide] = useState<Side | null>(null);
    const [busy, setBusy] = useState(false);
    const submit = async (action: object) => {
        setBusy(true);
        await send(action);
        setBusy(false);
    };

    if (game.phase === "placing") {
        const taken = new Set(game.pieces.map((p) => p.at));
        const free = [...Array(SIZE * SIZE).keys()].filter((cell) => !taken.has(cell));
        return (
            <>
                <p>
                    {to === null
                        ? "Tippe auf ein freies Feld für deine Figur."
                        : "Passt das? Sonst tippe auf ein anderes Feld."}
                </p>
                <Board view={view} targets={busy ? [] : free} ghost={to} onSquare={setTo} />
                <div className="wall-confirm">
                    <button
                        className="broadcast-action"
                        type="button"
                        disabled={busy || to === null}
                        onClick={() => void submit({ type: "place", turn, cell: to })}
                    >
                        Figur setzen
                    </button>
                </div>
                <Standing view={view} />
            </>
        );
    }

    const piece = game.pieces.find((p) => p.id === pieceId) ?? null;
    const walls = piece && breakSide ? without(game.walls, piece.at, breakSide) : game.walls;
    const reach = piece
        ? destinations(game.pieces, walls, piece).filter((cell) => openSides(walls, cell).length > 0)
        : [];
    const own = game.pieces.filter((p) => p.owner === you).map((p) => p.at);
    const mayBreak = piece && game.breakers.includes(you) && walledSides(game.walls, piece.at).length > 0;
    const reset = (id: string | null) => {
        setPieceId(id);
        setTo(null);
        setSide(null);
        setBreaking(false);
        setBreakSide(null);
    };
    const tap = (cell: number) => {
        const mine = game.pieces.find((p) => p.owner === you && p.at === cell);
        // Tapping the picked up piece again means: stay, and build here.
        if (mine && mine.id !== pieceId) reset(mine.id);
        else {
            setTo(cell);
            setSide(null);
        }
    };
    const sides = piece && to !== null ? openSides(walls, to) : [];

    return (
        <>
            <p>
                {!piece
                    ? "Welche Figur? Tippe sie an."
                    : breaking && !breakSide
                      ? "Welche Mauer neben deiner Figur reißt du ein?"
                      : to === null
                        ? "Wohin? Höchstens 2 Felder, oder stehen bleiben."
                        : "Auf welche Seite kommt die Mauer?"}
            </p>
            <Board
                view={view}
                targets={busy ? [] : [...new Set([...own, ...reach])]}
                selected={pieceId}
                preview={piece ? { to: to ?? piece.at, side, breakSide } : undefined}
                onSquare={tap}
            />
            {piece && breaking && !breakSide && (
                <div className="wall-sides" role="group" aria-label="Mauer einreißen">
                    {BUTTONS.filter((s) => walledSides(game.walls, piece.at).includes(s)).map((s) => (
                        <button key={s} type="button" onClick={() => setBreakSide(s)}>
                            {ARROWS[s]} {SIDE_NAMES[s]}
                        </button>
                    ))}
                </div>
            )}
            {to !== null && (
                <div className="wall-sides" role="group" aria-label="Seite der Mauer">
                    {BUTTONS.map((s) => (
                        <button
                            key={s}
                            type="button"
                            disabled={!sides.includes(s)}
                            aria-pressed={side === s}
                            onClick={() => setSide(s)}
                        >
                            {ARROWS[s]} {SIDE_NAMES[s]}
                        </button>
                    ))}
                </div>
            )}
            <div className="wall-confirm">
                <button
                    className="broadcast-action"
                    type="button"
                    disabled={busy || !piece || to === null || !side}
                    onClick={() => void submit({ type: "move", turn, pieceId, to, side, breakSide })}
                >
                    Mauer bauen
                </button>
                {mayBreak && !breaking && (
                    <button
                        className="wall-break"
                        type="button"
                        onClick={() => {
                            setBreaking(true);
                            setTo(null);
                            setSide(null);
                        }}
                    >
                        ⚒ Mauer einreißen (noch {game.breakers.filter((id) => id === you).length}×)
                    </button>
                )}
                {(breaking || to !== null) && (
                    <button className="back-link" type="button" onClick={() => reset(pieceId)}>
                        Von vorn
                    </button>
                )}
                {!canMove(game, you) && (
                    <button className="back-link" type="button" onClick={() => void submit({ type: "pass", turn })}>
                        Aussetzen
                    </button>
                )}
            </div>
            <Standing view={view} />
        </>
    );
}
