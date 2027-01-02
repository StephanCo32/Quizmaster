import { playerRoutes } from "@/lib/game-api";
import { applyPlayerAction, HammerRuleError, playerActionSchema, toPlayerView } from "@/lib/hammer/game";
import { changeHammerGame, getHammerGame } from "@/lib/hammer/store";

export const { GET, POST } = playerRoutes({
    read: getHammerGame,
    view: (game, token) => toPlayerView(game.revision, game.state, token, Date.now()),
    schema: playerActionSchema,
    ruleError: HammerRuleError,
    run: ({ gameId, token }, action, arrived) =>
        changeHammerGame(gameId, (state) =>
            applyPlayerAction(state, token, action, arrived, () => crypto.randomUUID()),
        ),
});
