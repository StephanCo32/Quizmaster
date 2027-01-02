import { hostRoutes } from "@/lib/game-api";
import { applyHostAction, HammerRuleError, hostActionSchema, toHostView, type HammerState } from "@/lib/hammer/game";
import { changeHammerGame, getHammerGame, getItem, markPlayed } from "@/lib/hammer/store";

// The items that are on the block or sold in this state.
const taken = (state: HammerState) =>
    new Set([...state.sold.map((sale) => sale.id), ...(state.lot?.status === "unsold" ? [] : [state.lot?.id])]);

export const { GET, POST } = hostRoutes({
    read: getHammerGame,
    view: (game) => toHostView(game.revision, game.state, Date.now()),
    schema: hostActionSchema,
    ruleError: HammerRuleError,
    async run({ hostId, gameId }, action) {
        const item = action.type === "call" ? await getItem(hostId, action.itemId) : null;
        let before: HammerState | undefined;
        const game = await changeHammerGame(
            gameId,
            (state) => {
                before = state;
                return applyHostAction(state, action, Date.now(), item ?? undefined);
            },
            hostId,
        );
        if (!game) return null;
        // An item that was sold or is being sold counts as played; a lot taken back does not.
        const was = taken(before!);
        const now = taken(game.state);
        for (const id of now) if (id && !was.has(id)) await markPlayed(hostId, id, new Date().toISOString());
        for (const id of was) if (id && !now.has(id)) await markPlayed(hostId, id, null);
        return game;
    },
});
