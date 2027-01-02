import { computerAction, type Level } from "./computer";
import type { WallState } from "./game";

// Runs beside the page, so that the board stays responsive while the computer thinks.
self.onmessage = ({ data }: MessageEvent<{ id: number; state: WallState; level: Level }>) =>
    self.postMessage({ id: data.id, action: computerAction(data.state, data.level) });
