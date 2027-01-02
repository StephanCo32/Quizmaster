import { playerRoutes } from "@/lib/game-api";
import { applyPlayerAction, WallRuleError, playerActionSchema, toWallView } from "@/lib/wall/game";
import { changeWallGame, getSettledWallGame } from "@/lib/wall/store";

export const { GET, POST } = playerRoutes({
    read: getSettledWallGame,
    view: (game, token) => toWallView(game.revision, game.state, Date.now(), token),
    schema: playerActionSchema,
    ruleError: WallRuleError,
    run: ({ gameId, token }, action, arrived) =>
        changeWallGame(gameId, (state) => applyPlayerAction(state, token, action, arrived, () => crypto.randomUUID())),
});
