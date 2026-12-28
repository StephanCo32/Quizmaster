export type GameKind = "quizmaster" | "duell" | "zeit" | "leitung" | "hammer" | "rangelei" | "wall";

export type PartyGame = {
    kind: GameKind | null;
    revision: number;
    // The evening is over: every screen shows the winners.
    ceremony: boolean;
    // The last game of each kind in this Party, so that it can be taken up again.
    duelGameId: string | null;
    timeGameId: string | null;
    callGameId: string | null;
    hammerGameId: string | null;
    rankGameId: string | null;
    wallGameId: string | null;
};

export const GAME_NAMES: Record<GameKind, string> = {
    quizmaster: "Quizmaster",
    duell: "Duell um die Geld",
    zeit: "Zeitauktion",
    leitung: "Heiße Leitung",
    hammer: "Unter dem Hammer",
    rangelei: "Rangelei",
    wall: "Wall Go",
};

// Quizmaster lives in the Party itself; every other game has its own record.
export const gameIdOf = (game: PartyGame, kind: Exclude<GameKind, "quizmaster">) =>
    ({
        duell: game.duelGameId,
        zeit: game.timeGameId,
        leitung: game.callGameId,
        hammer: game.hammerGameId,
        rangelei: game.rankGameId,
        wall: game.wallGameId,
    })[kind];

// What a screen shows; when this changes, it has to load another page.
export const screenKey = (game: PartyGame) => {
    if (game.ceremony) return "ehrung";
    if (!game.kind || game.kind === "quizmaster") return "quizmaster";
    return `${game.kind}:${gameIdOf(game, game.kind)}`;
};
