import "server-only";
import { gameStore } from "@/lib/game-store";
import type { TimeGameRow } from "@/lib/supabase/database.types";
import { createTimeState, toHostView, toTimeScreen, type TimeState } from "./game";

// Phones only reload for what they show; who holds is nobody else's business.
const forPlayers = (state: TimeState) =>
    JSON.stringify([
        state.current?.startsAt,
        state.history.length,
        state.players,
        state.voided,
        state.finished,
        // A phone whose pool ran out has to hear that its buzzer let go.
        state.players.filter((player) => state.current?.times[player.id] === player.remainingMs).map((p) => p.id),
    ]);

const store = gameStore(
    "time_games",
    "time_game_unavailable",
    (before, after) => forPlayers(before) !== forPlayers(after),
);
export const listTimeGames = store.list;
export const getTimeGame = store.get;
export const changeTimeGame = store.change;

export const createTimeGame = (hostId: string, title: string, rounds: number, minutes: number) =>
    store.create(hostId, title, createTimeState(rounds, minutes));

export const deleteTimeGame = store.remove;

// What a page starts with, stamped with the server's time.
export const firstScreen = (game: TimeGameRow) => toTimeScreen(game.title, game.revision, game.state, Date.now());
export const firstHostView = (game: TimeGameRow) => toHostView(game.revision, game.state, Date.now());
