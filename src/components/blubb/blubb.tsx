"use client";

import { ArrowLeftRight, ChevronLeft, Music, Undo2, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    angleTo,
    center,
    clampAngle,
    disarm,
    HEIGHT,
    inDanger,
    LINE,
    newGame,
    POWERS,
    SHOOTER,
    shoot,
    shotsLeft,
    swap,
    takePowerUp,
    trace,
    WIDTH,
    type Point,
    type Power,
    type Shot,
    type State,
} from "@/lib/blubb/game";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { COLORS, Defs, Glass, Octopus, PowerBall, Sea, Sign } from "./art";
import { useBlubbSounds } from "./use-sounds";
import { useStored } from "@/lib/ui/use-stored";

const IDS = "field";
// Board units per second.
const SPEED = 1500;
const number = (value: number) => value.toLocaleString("de-DE");

const lengths = (path: Point[]) => path.slice(1).map((p, i) => Math.hypot(p.x - path[i].x, p.y - path[i].y));

// The place `distance` units along a path.
function along(path: Point[], distance: number): Point {
    const parts = lengths(path);
    for (let i = 0; i < parts.length; i++) {
        if (distance <= parts[i])
            return {
                x: path[i].x + ((path[i + 1].x - path[i].x) * distance) / (parts[i] || 1),
                y: path[i].y + ((path[i + 1].y - path[i].y) * distance) / (parts[i] || 1),
            };
        distance -= parts[i];
    }
    return path[path.length - 1];
}

// Dots for the aim: up to the first wall, or the whole way with the telescope.
function aimDots(state: State, angle: number) {
    const { path } = trace(state, angle);
    const shown = state.scope ? path : path.slice(0, 2);
    const total = lengths(shown).reduce((sum, part) => sum + part, 0);
    return Array.from({ length: Math.floor((total - 30) / 24) }, (_, i) => along(shown, 40 + i * 24));
}

type Flight = { shot: Shot; after: State; at: Point };
type Burst = { id: number; shot: Shot };

export function Blubb() {
    const [game, setGame] = useState<State | null>(null);
    const [angle, setAngle] = useState<number | null>(null);
    const [flight, setFlight] = useState<Flight | null>(null);
    const [bursts, setBursts] = useState<Burst[]>([]);
    const [mark, setMark] = useState<Point | null>(null);
    const [record, setRecord] = useStored("blubb.record", 0);
    // The record when this round began, to know whether it was beaten.
    const [before, setBefore] = useState(0);
    const svg = useRef<SVGSVGElement>(null);
    const aiming = useRef(false);
    const frame = useRef(0);
    const count = useRef(0);
    const running = Boolean(game && !game.over);
    const sound = useBlubbSounds(running);
    useStayAwake(() => undefined);

    useEffect(() => () => cancelAnimationFrame(frame.current), []);
    useEffect(() => {
        if (!mark) return;
        const timer = setTimeout(() => setMark(null), 3500);
        return () => clearTimeout(timer);
    }, [mark]);

    const start = () => {
        sound.wake();
        setBefore(record);
        setBursts([]);
        setMark(null);
        setFlight(null);
        setGame(newGame());
    };

    const land = useCallback(
        (old: State, after: State, shot: Shot) => {
            setFlight(null);
            setGame(after);
            setMark(shot.popped.length ? null : shot.landed);
            const id = ++count.current;
            setBursts((now) => [...now, { id, shot }]);
            setTimeout(() => setBursts((now) => now.filter((burst) => burst.id !== id)), 1400);
            if (after.score > record) setRecord(after.score);
            if (!shot.popped.length) sound.play("stick");
            shot.popped.slice(0, 8).forEach((_, i) => sound.play("pop", i * 0.045, i + after.chain - 1));
            shot.fallen.slice(0, 6).forEach((_, i) => sound.play("fall", 0.25 + i * 0.07, i));
            if (shot.earned.length) sound.play("power", 0.35);
            if (shot.rowsAdded) sound.play("ceiling", 0.15);
            if (after.over) sound.play(before && after.score > before ? "record" : "over", 0.4);
            else if (inDanger(after) && !inDanger(old)) sound.play("danger", 0.6);
        },
        [before, record, setRecord, sound],
    );

    const fire = useCallback(
        (at: number) => {
            if (!game || game.over || flight) return;
            const { state: after, shot } = shoot(game, at);
            if (!shot) return;
            sound.play("shot");
            const total = lengths(shot.path).reduce((sum, part) => sum + part, 0);
            const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            const begin = performance.now();
            const step = (now: number) => {
                const distance = ((now - begin) / 1000) * SPEED;
                if (distance >= total || still) {
                    land(game, after, shot);
                    return;
                }
                setFlight({ shot, after, at: along(shot.path, distance) });
                frame.current = requestAnimationFrame(step);
            };
            setFlight({ shot, after, at: shot.path[0] });
            frame.current = requestAnimationFrame(step);
        },
        [game, flight, land, sound],
    );

    // Arrow keys turn, space shoots, S swaps: for playing on a laptop.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (!running) return;
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                setAngle((now) => clampAngle((now ?? 0) + (event.key === "ArrowLeft" ? -0.035 : 0.035)));
            } else if (event.key === " " || event.key === "ArrowUp") {
                event.preventDefault();
                fire(angle ?? 0);
            } else if (event.key === "s" && !flight) setGame((now) => now && swap(now));
        };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [running, angle, fire, flight]);

    // Where the pointer is, in board units.
    const pointed = (event: React.PointerEvent): number | null => {
        const matrix = svg.current?.getScreenCTM();
        if (!matrix) return null;
        const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
        return angleTo(point);
    };

    const loaded = game?.armed ?? null;
    const danger = game ? inDanger(game) && !game.over : false;
    const slots = [0, 1, 2].map((i) => game?.powers[i]);
    const left = game ? shotsLeft(game) : 0;
    const newRecord = Boolean(game?.over && game.score > before && before > 0);

    return (
        <main className="blubb" lang="de">
            <header className="blubb-head">
                <Link href="/" aria-label="Zur Startseite">
                    <ChevronLeft aria-hidden="true" />
                </Link>
                <h1>Tiefenblubb</h1>
                <span>
                    <button
                        type="button"
                        aria-label="Effekte"
                        aria-pressed={sound.effects}
                        onClick={sound.toggleEffects}
                    >
                        {sound.effects ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
                    </button>
                    <button type="button" aria-label="Musik" aria-pressed={sound.music} onClick={sound.toggleMusic}>
                        <Music aria-hidden="true" />
                    </button>
                </span>
            </header>
            <dl className="blubb-stats">
                <div>
                    <dt>Punkte</dt>
                    <dd>{number(game?.score ?? 0)}</dd>
                </div>
                <div>
                    <dt>Kette</dt>
                    <dd>×{Math.min(5, Math.max(1, game?.chain ?? 0))}</dd>
                </div>
                <div>
                    <dt>Rekord</dt>
                    <dd>{number(record)}</dd>
                </div>
            </dl>
            <div className="blubb-field">
                <svg
                    ref={svg}
                    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                    preserveAspectRatio="xMidYMax meet"
                    role="img"
                    aria-label="Spielfeld: ziehen zum Zielen, loslassen schießt"
                    onPointerDown={(event) => {
                        if (!running) return;
                        aiming.current = true;
                        event.currentTarget.setPointerCapture(event.pointerId);
                        setAngle(pointed(event));
                    }}
                    onPointerMove={(event) => {
                        // A mouse aims just by hovering; a finger while it is down.
                        if (running && (aiming.current || event.pointerType === "mouse")) setAngle(pointed(event));
                    }}
                    onPointerUp={(event) => {
                        if (!aiming.current) return;
                        aiming.current = false;
                        const at = pointed(event);
                        if (at !== null) fire(at);
                        if (event.pointerType !== "mouse") setAngle(null);
                    }}
                    onPointerCancel={() => {
                        aiming.current = false;
                        setAngle(null);
                    }}
                >
                    <Defs ids={IDS} />
                    <Sea />
                    <path className={danger ? "blubb-line danger" : "blubb-line"} d={`M8 ${LINE} H${WIDTH - 8}`} />
                    {game && (
                        // The key changes when the ceiling moves, so the rows slide in again.
                        <g key={game.shift} className="blubb-rows">
                            {game.rows.map((row, r) =>
                                row.map((bubble, c) => {
                                    if (!bubble) return null;
                                    const p = center(game, { row: r, col: c });
                                    return (
                                        <g key={`${r}-${c}`} transform={`translate(${p.x} ${p.y})`}>
                                            <Glass ids={IDS} color={bubble.color} power={bubble.power} />
                                        </g>
                                    );
                                }),
                            )}
                        </g>
                    )}
                    {mark && <circle className="blubb-mark" cx={mark.x} cy={mark.y} r="24" />}
                    {bursts.map(({ id, shot }) => (
                        <g key={id} aria-hidden="true">
                            {shot.popped.map((b, i) => (
                                <g key={i} transform={`translate(${b.x} ${b.y})`}>
                                    <g className="blubb-pop" style={{ animationDelay: `${Math.min(i, 8) * 45}ms` }}>
                                        {Array.from({ length: 8 }, (_, k) => (
                                            <circle
                                                key={k}
                                                cx={Math.cos((k * Math.PI) / 4) * 20}
                                                cy={Math.sin((k * Math.PI) / 4) * 20}
                                                r={k % 2 ? 2.5 : 4}
                                                fill={COLORS[b.color]}
                                            />
                                        ))}
                                        <circle r="19" fill="none" stroke="#fff" strokeWidth="2" />
                                    </g>
                                </g>
                            ))}
                            {shot.fallen.map((b, i) => (
                                <g key={i} transform={`translate(${b.x} ${b.y})`}>
                                    <g className="blubb-fall" style={{ animationDelay: `${i * 40}ms` }}>
                                        <Glass ids={IDS} color={b.color} power={b.power} />
                                    </g>
                                </g>
                            ))}
                            {shot.gained > 0 && (
                                <text className="blubb-gain" x={shot.landed.x} y={shot.landed.y + 8}>
                                    +{number(shot.gained)}
                                </text>
                            )}
                        </g>
                    ))}
                    {game &&
                        !game.over &&
                        !flight &&
                        angle !== null &&
                        aimDots(game, angle).map((dot, i) => (
                            <circle
                                key={i}
                                className="blubb-dot"
                                cx={dot.x}
                                cy={dot.y}
                                r={Math.max(2.5, 5.5 - i * 0.18)}
                                fill={loaded ? "#ffe27a" : COLORS[game.current]}
                            />
                        ))}
                    <g transform={`translate(${SHOOTER.x} 554)`}>
                        <Octopus />
                    </g>
                    {game && !flight && (
                        <g transform={`translate(${SHOOTER.x} ${SHOOTER.y})`}>
                            {loaded ? <PowerBall power={loaded} /> : <Glass ids={IDS} color={game.current} r={23} />}
                        </g>
                    )}
                    {flight && (
                        <g transform={`translate(${flight.at.x} ${flight.at.y})`}>
                            {flight.shot.power ? (
                                <PowerBall power={flight.shot.power} />
                            ) : (
                                <Glass ids={IDS} color={flight.shot.color} />
                            )}
                        </g>
                    )}
                    {game && !game.over && (
                        // How many shots until the next row moves in.
                        <g
                            className={left === 1 ? "blubb-wait soon" : "blubb-wait"}
                            transform="translate(64 506)"
                            role="img"
                            aria-label={`Neue Reihe in ${left} ${left === 1 ? "Schuss" : "Schüssen"}`}
                        >
                            <rect x="-52" y="-22" width="104" height="54" rx="16" />
                            {Array.from({ length: left }, (_, i) => (
                                <circle key={i} cx={(i - (left - 1) / 2) * 15} cy="-6" r="5.5" />
                            ))}
                            <text y="22">neue Reihe</text>
                        </g>
                    )}
                    {loaded && !flight && (
                        // Back to an ordinary shot: left of the octopus.
                        <g
                            className="blubb-next blubb-back"
                            transform="translate(90 568)"
                            role="button"
                            aria-label={`${POWERS[loaded].name} zurücklegen`}
                            tabIndex={0}
                            onPointerDown={(event) => event.stopPropagation()}
                            onPointerUp={(event) => event.stopPropagation()}
                            onClick={() => setGame(game && disarm(game))}
                            onKeyDown={(event) => {
                                if (event.key === "Enter") setGame(game && disarm(game));
                            }}
                        >
                            <circle r="25" />
                            <g transform="translate(-13 -13)">
                                <Undo2 width="26" height="26" />
                            </g>
                            <text y="38">zurück</text>
                        </g>
                    )}
                    {game && (
                        <g
                            className="blubb-next"
                            transform="translate(300 560)"
                            role="button"
                            aria-label="Blase tauschen"
                            tabIndex={0}
                            onPointerDown={(event) => event.stopPropagation()}
                            onPointerUp={(event) => event.stopPropagation()}
                            onClick={() => !flight && setGame(swap(game))}
                            onKeyDown={(event) => {
                                if (event.key === "Enter" && !flight) setGame(swap(game));
                            }}
                        >
                            <circle r="27" />
                            <Glass ids={IDS} color={game.next} r={15} />
                            <g transform="translate(-8 26)">
                                <ArrowLeftRight width="16" height="16" />
                            </g>
                        </g>
                    )}
                </svg>
                {!game && (
                    <div className="blubb-card">
                        <h2>So geht’s</h2>
                        <ul>
                            <li>Ziehen zum Zielen, loslassen schießt.</li>
                            <li>Drei gleiche platzen. Was dann lose hängt, fällt mit und zählt doppelt.</li>
                            <li>Die Punkte unten links zählen die Schüsse bis zur nächsten Reihe.</li>
                            <li>Blasen mit Zeichen bringen dir ein Power-up.</li>
                            <li>Erreichen die Blasen die Linie, ist Schluss.</li>
                        </ul>
                        <button type="button" className="blubb-go" onClick={start}>
                            Losblubbern
                        </button>
                    </div>
                )}
                {game?.over && (
                    <div className="blubb-card" role="status">
                        <h2>{newRecord ? "Neuer Rekord!" : "Abgetaucht!"}</h2>
                        <p className="blubb-final">{number(game.score)}</p>
                        <p>{newRecord ? `Vorher ${number(before)}` : `Rekord ${number(record)}`}</p>
                        <button type="button" className="blubb-go" onClick={start}>
                            Noch einmal
                        </button>
                        <Link href="/">Zur Startseite</Link>
                    </div>
                )}
            </div>
            <div className="blubb-slots" role="group" aria-label="Power-ups">
                {slots.map((power, i) =>
                    power ? (
                        <button
                            key={i}
                            type="button"
                            disabled={!running || Boolean(flight)}
                            onClick={() => setGame(game && takePowerUp(game, i))}
                        >
                            <Badge power={power} />
                            <span>{POWERS[power].name}</span>
                        </button>
                    ) : (
                        <span key={i} className="blubb-empty">
                            <span>frei</span>
                        </span>
                    ),
                )}
                {Boolean(game?.scope) && <p>Fernrohr: noch {game!.scope} Schüsse</p>}
            </div>
            <aside className="blubb-legend">
                <h2>Power-ups</h2>
                <ul>
                    {(Object.keys(POWERS) as Power[]).map((power) => (
                        <li key={power}>
                            <Badge power={power} />
                            <span>
                                <b>{POWERS[power].name}</b>
                                {POWERS[power].what}
                            </span>
                        </li>
                    ))}
                </ul>
                <p>Maus zielt, Klick schießt. Oder Pfeiltasten und Leertaste, S tauscht.</p>
            </aside>
        </main>
    );
}

function Badge({ power }: { power: Power }) {
    return (
        <svg className={`blubb-badge ${power}`} width="40" height="40" viewBox="-20 -20 40 40" aria-hidden="true">
            <Sign power={power} scale={1.25} />
        </svg>
    );
}
