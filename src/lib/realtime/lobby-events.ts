export const lobbyInvalidationEvent = "projection-invalidated";

export type LobbyInvalidation = {
    gameSessionId: string;
    revision: number;
    // false: nothing on a Player's phone changed, so phones skip the refetch.
    affectsPlayers?: boolean;
};

export function lobbyChannel(gameSessionId: string) {
    return `game-session:${gameSessionId}`;
}
