import "server-only";
import type { ReactNode } from "react";
import { DuelScreenView } from "@/components/duel/duel-screen";
import { HammerScreenView } from "@/components/hammer/screen";
import { CallScreenView } from "@/components/leitung/screen";
import { RangeleiScreenView } from "@/components/rangelei/screen";
import { WallScreen } from "@/components/wall/screen";
import { ZeitScreen } from "@/components/zeit/screen";
import { toDuelScreen } from "@/lib/duel/game";
import { getGame } from "@/lib/duel/store";
import { firstScreen as firstHammerScreen, getHammerGame } from "@/lib/hammer/store";
import { firstScreen as firstCallScreen, getCallGame } from "@/lib/leitung/store";
import type { RecordedKind } from "@/lib/party-game/games";
import { firstScreen as firstRankScreen, getRankGame } from "@/lib/rangelei/store";
import { firstWallView, getSettledWallGame } from "@/lib/wall/store";
import { firstScreen as firstTimeScreen, getTimeGame } from "@/lib/zeit/store";

// What the TV shows for each game, or null when that game is gone.
export const SCREENS: Record<RecordedKind, (gameId: string, partyCode: string) => Promise<ReactNode>> = {
    duell: async (id) => {
        const game = await getGame(id);
        return (
            game && (
                <DuelScreenView gameId={game.id} initialScreen={toDuelScreen(game.title, game.revision, game.state)} />
            )
        );
    },
    zeit: async (id, partyCode) => {
        const game = await getTimeGame(id);
        return game && <ZeitScreen gameId={game.id} initial={firstTimeScreen(game)} joinPath={`/join/${partyCode}`} />;
    },
    leitung: async (id) => {
        const game = await getCallGame(id);
        return game && <CallScreenView gameId={game.id} initial={firstCallScreen(game)} />;
    },
    hammer: async (id) => {
        const game = await getHammerGame(id);
        return game && <HammerScreenView gameId={game.id} initial={firstHammerScreen(game)} />;
    },
    rangelei: async (id) => {
        const game = await getRankGame(id);
        return game && <RangeleiScreenView gameId={game.id} initial={firstRankScreen(game)} />;
    },
    wall: async (id) => {
        const game = await getSettledWallGame(id);
        return game && <WallScreen gameId={game.id} initial={firstWallView(game)} />;
    },
};
