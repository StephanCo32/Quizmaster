import { hostRoutes } from "@/lib/game-api";
import { applyHostAction, CallRuleError, hostActionSchema, toHostView } from "@/lib/leitung/game";
import { changeCallGame, getCallGame, getDecidedCallGame, markPlayed, pickTopic } from "@/lib/leitung/store";

export const { GET, POST } = hostRoutes({
    read: getDecidedCallGame,
    view: (game) => toHostView(game.revision, game.state, Date.now()),
    schema: hostActionSchema,
    ruleError: CallRuleError,
    async run({ hostId, gameId }, action) {
        const before = await getCallGame(gameId, hostId);
        if (!before) return null;
        // Only a start needs a topic, and only one that is still due.
        const topic =
            action.type === "start" && action.round === before.state.roundsPlayed + 1
                ? await pickTopic(hostId, before.state.settings.repeat, action.topicId)
                : null;
        const game = await changeCallGame(
            gameId,
            (state) => applyHostAction(state, action, Date.now(), topic ?? undefined),
            hostId,
        );
        if (game && topic && game.state.round?.topic === topic.title)
            await markPlayed(hostId, topic.id, new Date().toISOString());
        return game;
    },
});
