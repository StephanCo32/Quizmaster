import { screenRoute } from "@/lib/game-api";
import { toTimeScreen } from "@/lib/zeit/game";
import { getSettledTimeGame } from "@/lib/zeit/store";

// Public on purpose: only the clock and results are returned.
export const GET = screenRoute(getSettledTimeGame, (game) =>
    toTimeScreen(game.title, game.revision, game.state, Date.now()),
);
