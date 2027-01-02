import { screenRoute } from "@/lib/game-api";
import { toCallScreen } from "@/lib/leitung/game";
import { getDecidedCallGame } from "@/lib/leitung/store";

// Public on purpose: covered words are never returned.
export const GET = screenRoute(getDecidedCallGame, (game) =>
    toCallScreen(game.title, game.revision, game.state, Date.now()),
);
