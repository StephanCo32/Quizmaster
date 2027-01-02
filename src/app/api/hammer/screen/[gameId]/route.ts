import { screenRoute } from "@/lib/game-api";
import { toHammerScreen } from "@/lib/hammer/game";
import { getHammerGame } from "@/lib/hammer/store";

// Public on purpose: the worth of an item is never returned early.
export const GET = screenRoute(getHammerGame, (game) =>
    toHammerScreen(game.title, game.revision, game.state, Date.now()),
);
