import { playerRoutes } from "@/lib/game-api";
import { applyPlayerAction, RangeleiRuleError, playerActionSchema, toPlayerView } from "@/lib/rangelei/game";
import { changeRankGame, getRankGame } from "@/lib/rangelei/store";

export const { GET, POST } = playerRoutes({
    read: getRankGame,
    view: (game, token) => toPlayerView(game.revision, game.state, token, Date.now()),
    schema: playerActionSchema,
    ruleError: RangeleiRuleError,
    run: ({ gameId, token }, action, arrived) =>
        changeRankGame(gameId, (state) => applyPlayerAction(state, token, action, arrived, () => crypto.randomUUID())),
});
