import { hostRoutes } from "@/lib/game-api";
import { applyHostAction, hostActionSchema, RangeleiRuleError, toHostView } from "@/lib/rangelei/game";
import { changeRankGame, getRankGame, getRankList, markListPlayed } from "@/lib/rangelei/store";

export const { GET, POST } = hostRoutes({
    read: getRankGame,
    view: (game) => toHostView(game.revision, game.state, Date.now()),
    schema: hostActionSchema,
    ruleError: RangeleiRuleError,
    async run({ hostId, gameId }, action) {
        const list = action.type === "start" ? await getRankList(hostId, action.listId) : null;
        const game = await changeRankGame(
            gameId,
            (state) => applyHostAction(state, action, Date.now(), list ?? undefined),
            hostId,
        );
        if (game && action.type === "start" && game.state.round?.list.id === action.listId)
            await markListPlayed(hostId, action.listId, new Date().toISOString());
        return game;
    },
});
