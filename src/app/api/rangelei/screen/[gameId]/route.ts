import { screenRoute } from "@/lib/game-api";
import { toRangeleiScreen } from "@/lib/rangelei/game";
import { getRankGame } from "@/lib/rangelei/store";

// Public on purpose: no value is returned before the Host uncovers them.
export const GET = screenRoute(getRankGame, (game) =>
    toRangeleiScreen(game.title, game.revision, game.state, Date.now()),
);
