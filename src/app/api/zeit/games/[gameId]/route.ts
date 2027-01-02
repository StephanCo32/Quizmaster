import { hostDelete, hostRoutes } from "@/lib/game-api";
import { applyHostAction, hostActionSchema, TimeRuleError, toHostView } from "@/lib/zeit/game";
import { changeTimeGame, deleteTimeGame, getSettledTimeGame } from "@/lib/zeit/store";

export const { GET, POST } = hostRoutes({
    read: getSettledTimeGame,
    view: (game) => toHostView(game.revision, game.state, Date.now()),
    schema: hostActionSchema,
    ruleError: TimeRuleError,
    run: ({ hostId, gameId }, action) =>
        changeTimeGame(
            gameId,
            (state) => applyHostAction(state, action, Date.now(), () => crypto.randomUUID()),
            hostId,
        ),
});

export const DELETE = hostDelete(deleteTimeGame);
