import { playerRoutes } from "@/lib/game-api";
import { applyPlayerAction, TimeRuleError, playerActionSchema, toPlayerView } from "@/lib/zeit/game";
import { changeTimeGame, getSettledTimeGame } from "@/lib/zeit/store";

export const { GET, POST } = playerRoutes({
    read: getSettledTimeGame,
    view: (game, token) => toPlayerView(game.revision, game.state, token, Date.now()),
    schema: playerActionSchema,
    ruleError: TimeRuleError,
    run: ({ gameId, token }, action) =>
        changeTimeGame(gameId, (state) =>
            applyPlayerAction(state, token, action, Date.now(), () => crypto.randomUUID()),
        ),
});
