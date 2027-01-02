import { computerAction, type Level } from "./computer";
import type { PlayerAction, WallState } from "./game";

let worker: Worker | null = null;
let broken = false;
let asked = 0;

// The move of the computer, thought out beside the page. Without a worker the page does it itself:
// a short stutter is better than a game that stands still.
export function think(state: WallState, level: Level): Promise<PlayerAction> {
    const here = () => computerAction(state, level);
    if (broken) return Promise.resolve().then(here);
    return new Promise((resolve) => {
        const fail = () => {
            broken = true;
            worker?.terminate();
            worker = null;
            resolve(here());
        };
        try {
            worker ??= new Worker(new URL("./computer.worker.ts", import.meta.url), { type: "module" });
        } catch {
            return fail();
        }
        const id = ++asked;
        const from = worker;
        from.addEventListener("message", function answer({ data }: MessageEvent<{ id: number; action: PlayerAction }>) {
            if (data.id !== id) return;
            from.removeEventListener("message", answer);
            from.removeEventListener("error", fail);
            resolve(data.action);
        });
        from.addEventListener("error", fail, { once: true });
        from.postMessage({ id, state, level });
    });
}
