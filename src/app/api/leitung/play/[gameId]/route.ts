import { playerRoutes } from "@/lib/game-api";
import { applyPlayerAction, CallRuleError, playerActionSchema, toPlayerView } from "@/lib/leitung/game";
import { changeCallGame, getDecidedCallGame } from "@/lib/leitung/store";

export const { GET, POST } = playerRoutes({
    read: getDecidedCallGame,
    view: (game, token) => toPlayerView(game.revision, game.state, token, Date.now()),
    schema: playerActionSchema,
    ruleError: CallRuleError,
    run: ({ gameId, token }, action, arrived) =>
        changeCallGame(gameId, (state) =>
            applyPlayerAction(state, token, action, arrived, Math.random, () => crypto.randomUUID()),
        ),
});
