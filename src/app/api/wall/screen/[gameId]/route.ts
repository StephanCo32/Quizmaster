import { screenRoute } from "@/lib/game-api";
import { toWallView } from "@/lib/wall/game";
import { getSettledWallGame } from "@/lib/wall/store";

// Public on purpose: nothing on the board is secret.
export const GET = screenRoute(getSettledWallGame, (game) => toWallView(game.revision, game.state, Date.now()));
