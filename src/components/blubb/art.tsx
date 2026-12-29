// Tiefenblubb's drawings: glass bubbles, the sea around them and the octopus that shoots.
import { RADIUS, type Power } from "@/lib/blubb/game";

export const COLORS = ["#ff6b7d", "#ffc94d", "#45d98a", "#3fb8ff", "#b57bff", "#ff8f3d"];

// Gradient ids carry a prefix: two drawings on one page must not share them.
export function Defs({ ids }: { ids: string }) {
    return (
        <defs>
            {COLORS.map((color, i) => (
                <radialGradient key={color} id={`${ids}${i}`} cx=".36" cy=".3" r=".8">
                    <stop offset="0" stopColor="#fff" stopOpacity=".9" />
                    <stop offset=".35" stopColor={color} stopOpacity=".92" />
                    <stop offset="1" stopColor={color} stopOpacity=".62" />
                </radialGradient>
            ))}
        </defs>
    );
}

export function Sign({ power, scale = 1 }: { power: Power; scale?: number }) {
    return (
        <g transform={`scale(${scale})`} strokeLinejoin="round" strokeLinecap="round">
            {power === "bomb" && (
                <>
                    <circle cx="-1" cy="2" r="8" fill="#241536" stroke="#fff" strokeOpacity=".5" />
                    <path d="M4 -4 L8 -8" stroke="#241536" strokeWidth="3.5" />
                    <circle cx="10" cy="-10" r="3" fill="#ffd23f" />
                    <circle cx="-4" cy="-1" r="2" fill="#fff" opacity=".7" />
                </>
            )}
            {power === "bolt" && (
                <path d="M2 -12 L-8 2 H-1 L-3 12 L9 -3 H1 Z" fill="#fff36a" stroke="#4a2b00" strokeWidth="1.6" />
            )}
            {power === "rainbow" &&
                ["#ff4f6d", "#ffbe1f", "#37c96b", "#2aa8ff"].map((color, i) => (
                    <path
                        key={color}
                        d={`M${-11 + i * 2.6} 6 A${11 - i * 2.6} ${11 - i * 2.6} 0 0 1 ${11 - i * 2.6} 6`}
                        fill="none"
                        stroke={color}
                        strokeWidth="2.8"
                    />
                ))}
            {power === "vortex" && (
                <path
                    d="M0 0 C3 -2 5 2 2 4 C-3 7 -8 2 -5 -4 C-2 -10 9 -9 10 0 C11 8 2 13 -6 10"
                    fill="none"
                    stroke="#fff"
                    strokeWidth="2.8"
                />
            )}
            {power === "scope" && (
                <g stroke="#fff" strokeWidth="2.4" fill="none">
                    <circle r="8" />
                    <path d="M0 -12 V-4 M0 4 V12 M-12 0 H-4 M4 0 H12" />
                </g>
            )}
        </g>
    );
}

// One bubble around 0/0; whoever draws it moves it into place.
export function Glass({
    ids,
    color,
    power,
    r = RADIUS - 1,
}: {
    ids: string;
    color: number;
    power?: Power;
    r?: number;
}) {
    return (
        <g>
            <circle r={r} fill={`url(#${ids}${color})`} />
            <circle r={r - 0.8} fill="none" stroke="#fff" strokeOpacity=".45" />
            <ellipse
                cx={-r * 0.33}
                cy={-r * 0.42}
                rx={r * 0.36}
                ry={r * 0.2}
                fill="#fff"
                opacity=".85"
                transform={`rotate(-32 ${-r * 0.33} ${-r * 0.42})`}
            />
            <path
                d={`M${r * 0.62} ${r * 0.25} Q${r * 0.4} ${r * 0.68} ${-r * 0.1} ${r * 0.72}`}
                fill="none"
                stroke="#fff"
                strokeOpacity=".6"
                strokeWidth="2"
                strokeLinecap="round"
            />
            {power && <Sign power={power} scale={r / 20} />}
        </g>
    );
}

// What a power-up looks like in the launcher and in the flight.
export function PowerBall({ power, r = RADIUS }: { power: Power; r?: number }) {
    return (
        <g>
            <circle r={r} fill="#123a5c" stroke="#fff" strokeWidth="2" />
            <circle r={r + 4} fill="none" stroke="#ffe27a" strokeOpacity=".7" strokeWidth="2" strokeDasharray="5 6" />
            <Sign power={power} scale={r / 15} />
        </g>
    );
}

export function Sea() {
    return (
        <g aria-hidden="true">
            {[40, 130, 250, 330].map((x, i) => (
                <path
                    key={x}
                    className="blubb-ray"
                    d={`M${x} -10 L${x + 34} -10 L${x + 90 - i * 30} 640 L${x - 30 - i * 14} 640 Z`}
                    fill="#bdefff"
                />
            ))}
            <path
                d="M0 640 V600 C10 540 34 560 26 500 C52 540 40 570 58 640 Z M390 640 V600 C380 520 352 560 362 480 C330 540 350 570 326 640 Z"
                fill="#0b6b5c"
                opacity=".75"
            />
            {[
                [30, 330, 5],
                [360, 280, 8],
                [350, 395, 3],
                [52, 420, 3],
                [300, 455, 5],
                [88, 505, 4],
            ].map(([x, y, r], i) => (
                <circle
                    key={x}
                    className="blubb-rising"
                    style={{ animationDelay: `${-i * 1.7}s` }}
                    cx={x}
                    cy={y}
                    r={r}
                    fill="none"
                    stroke="#bdefff"
                    strokeOpacity=".5"
                />
            ))}
        </g>
    );
}

export function Octopus() {
    return (
        <g aria-hidden="true">
            <path
                d="M-75 46 C-65 12 -35 36 -27 6 M75 46 C67 12 37 36 27 6 M-45 50 C-45 31 -20 36 -17 12 M45 50 C45 31 22 36 17 12"
                fill="none"
                stroke="#e76fa6"
                strokeWidth="11"
                strokeLinecap="round"
            />
            <ellipse cy="8" rx="40" ry="34" fill="#ff86bb" />
            <ellipse cx="-13" cy="-6" rx="12" ry="8" fill="#fff" opacity=".4" />
            <g className="blubb-eyes">
                <circle cx="-13" cy="8" r="9" fill="#fff" />
                <circle cx="13" cy="8" r="9" fill="#fff" />
                <circle cx="-11" cy="5" r="4.5" fill="#05263d" />
                <circle cx="15" cy="5" r="4.5" fill="#05263d" />
            </g>
            <path d="M-7 23 Q0 30 7 23" fill="none" stroke="#7a2350" strokeWidth="2.6" strokeLinecap="round" />
        </g>
    );
}

// The picture on the start page: a little piece of the sea.
export function Poster() {
    const ids = "poster";
    const bubbles = [
        [13, 14, 0],
        [39, 14, 0],
        [65, 14, 3],
        [91, 14, 1],
        [26, 37, 2],
        [52, 37, 3],
        [78, 37, 1],
        [65, 60, 3],
    ];
    return (
        <svg viewBox="0 0 104 132" aria-hidden="true">
            <Defs ids={ids} />
            <linearGradient id="poster-sea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#1179a8" />
                <stop offset="1" stopColor="#04182b" />
            </linearGradient>
            <rect width="104" height="132" fill="url(#poster-sea)" />
            <path d="M18 0 H32 L52 132 H6 Z M66 0 H76 L104 132 H76 Z" fill="#bdefff" opacity=".1" />
            {bubbles.map(([x, y, color]) => (
                <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
                    <Glass ids={ids} color={color} r={12.5} />
                </g>
            ))}
            {[
                [48, 90],
                [55, 81],
                [60, 73],
            ].map(([x, y], i) => (
                <circle key={x} cx={x} cy={y} r={2.8 - i * 0.4} fill="#fff" />
            ))}
            <g transform="translate(40 112) scale(.46)">
                <Octopus />
            </g>
            <g transform="translate(40 101)">
                <Glass ids={ids} color={3} r={11} />
            </g>
            <circle cx="88" cy="94" r="4" fill="none" stroke="#bdefff" opacity=".6" />
            <circle cx="81" cy="112" r="2.5" fill="none" stroke="#bdefff" opacity=".6" />
        </svg>
    );
}
