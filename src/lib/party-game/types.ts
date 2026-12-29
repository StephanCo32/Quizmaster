import { GAMES, RECORDED_KINDS, type RecordedKind } from "./games";

export type GameKind = "quizmaster" | RecordedKind;

// The last game of each kind in this Party, so that it can be taken up again.
export type GameIds = Record<(typeof GAMES)[RecordedKind]["idKey"], string | null>;

export type PartyGame = GameIds & {
    kind: GameKind | null;
    revision: number;
    // The evening is over: every screen shows the winners.
    ceremony: boolean;
};

export const GAME_NAMES = {
    quizmaster: "Quizmaster",
    ...Object.fromEntries(RECORDED_KINDS.map((kind) => [kind, GAMES[kind].name])),
} as Record<GameKind, string>;

export const gameIdOf = (game: PartyGame, kind: RecordedKind) => game[GAMES[kind].idKey];

// What a screen shows; when this changes, it has to load another page.
export const screenKey = (game: PartyGame) => {
    if (game.ceremony) return "ehrung";
    if (!game.kind || game.kind === "quizmaster") return "quizmaster";
    return `${game.kind}:${gameIdOf(game, game.kind)}`;
};
