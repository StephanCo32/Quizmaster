export type GameKind = "quizmaster" | "duell" | "zeit" | "leitung";

export type PartyGame = {
    kind: GameKind | null;
    revision: number;
    // The evening is over: every screen shows the winners.
    ceremony: boolean;
    // The last game of each kind in this Party, so that it can be taken up again.
    duelGameId: string | null;
    timeGameId: string | null;
    callGameId: string | null;
};

// What a screen shows; when this changes, it has to load another page.
export const screenKey = (game: PartyGame) =>
    game.ceremony
        ? "ehrung"
        : game.kind === "duell"
          ? `duell:${game.duelGameId}`
          : game.kind === "zeit"
            ? `zeit:${game.timeGameId}`
            : game.kind === "leitung"
              ? `leitung:${game.callGameId}`
              : "quizmaster";
