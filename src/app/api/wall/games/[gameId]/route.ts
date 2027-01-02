import { hostRoutes } from "@/lib/game-api";
import { applyHostAction, hostActionSchema, toWallView, WallRuleError } from "@/lib/wall/game";
import { changeWallGame, getSettledWallGame } from "@/lib/wall/store";

export const { GET, POST } = hostRoutes({
    read: getSettledWallGame,
    view: (game) => toWallView(game.revision, game.state, Date.now()),
    schema: hostActionSchema,
    ruleError: WallRuleError,
    run: ({ hostId, gameId }, action) =>
        changeWallGame(gameId, (state) => applyHostAction(state, action, Date.now()), hostId),
});
