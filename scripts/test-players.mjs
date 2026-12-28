// Test players for trying a game alone: they join a Lobby on the local app and play along
// like phones would. Usage: npm run mitspieler -- ABC123 [number of players]
import { createHash, randomUUID } from "node:crypto";

const NAMES = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hanna"];
const base = process.env.APP_URL ?? "http://localhost:3000";
const [code, count = "6"] = process.argv.slice(2);

const stop = (message) => {
    console.error(message);
    process.exit(1);
};
// Never against the real evening.
if (!["localhost", "127.0.0.1"].includes(new URL(base).hostname)) stop("Die Test-Mitspieler laufen nur lokal.");
if (!/^[A-Za-z0-9]{6}$/.test(code ?? "")) stop("Aufruf: npm run mitspieler -- LOBBYCODE [Anzahl 1-8]");
const amount = Number(count);
if (!Number.isInteger(amount) || amount < 1 || amount > NAMES.length) stop("Anzahl: 1 bis 8.");
const lobby = code.toUpperCase();

const between = (from, to) => from + Math.random() * (to - from);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
// The same name in the same Lobby is the same "phone", so a restart takes up the old seats.
const uuidFor = (text) => {
    const hex = createHash("sha256").update(text).digest("hex");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

function phone(name) {
    const cookie = `quizmaster_player_id=${uuidFor(`test-player:${lobby}:${name}`)}`;
    const token = uuidFor(`test-buzzer:${lobby}:${name}`);
    return async (path, body, method = body ? "POST" : "GET") => {
        const response = await fetch(`${base}${path}`, {
            method,
            headers: { cookie, "x-zeit-token": token, ...(body && { "content-type": "application/json" }) },
            body: body && JSON.stringify(body),
        });
        return { ok: response.ok, status: response.status, data: await response.json().catch(() => null) };
    };
}

const say = (name, text) => console.log(`${name.padEnd(7)} ${text}`);

// Zeitauktion: join once, then hold the buzzer for a while in most rounds.
async function buzz(player, gameId) {
    const url = `/api/zeit/play/${gameId}`;
    if (player.seatedIn !== gameId) {
        const joined = await player.call(url, { type: "join", name: player.name });
        if (joined.ok) player.seatedIn = gameId;
        return;
    }
    const { data: view } = await player.call(url);
    const round = `${gameId}:${view?.startsAt}`;
    if (!view?.startsAt || !view.you || view.you.released || view.you.empty || player.buzzed === round) return;
    player.buzzed = round;
    if (Math.random() < 0.15) return say(player.name, "setzt in dieser Runde aus");
    const untilStart = view.startsAt - view.serverNow;
    const hold = Math.round(between(1, 12) * 10) * 100;
    void (async () => {
        await wait(Math.max(0, untilStart - between(300, 2500)));
        await player.call(url, { type: "press", round: view.round });
        await wait(Math.max(0, untilStart) + hold);
        await player.call(url, { type: "release", round: view.round, ms: hold });
        say(player.name, `hat ${(hold / 1000).toFixed(1)} s gehalten`);
    })().catch(() => undefined);
}

// Heiße Leitung: call now and then; the Host judges what "they" said.
async function ring(player, gameId) {
    const url = `/api/leitung/play/${gameId}`;
    if (player.seatedIn !== gameId) {
        const joined = await player.call(url, { type: "join", name: player.name });
        if (joined.ok) player.seatedIn = gameId;
        return;
    }
    const { data: view } = await player.call(url);
    if (!view?.round || !view.you || view.you.block !== null || view.you.calling || Math.random() > 0.08) return;
    const called = await player.call(url, { type: "call", round: view.round.number });
    if (called.ok) say(player.name, "ruft an");
}

// Rangelei: whoever is on turn takes any entry, puts it somewhere and locks it.
async function rank(player, gameId) {
    const url = `/api/rangelei/play/${gameId}`;
    if (player.seatedIn !== gameId) {
        const joined = await player.call(url, { type: "join", name: player.name });
        if (joined.ok) player.seatedIn = gameId;
        return;
    }
    const { data: view } = await player.call(url);
    const round = view?.round;
    if (!round || round.over || round.result || round.turn.locked || round.turn.playerId !== view.you?.id) return;
    // A moment to think, like everyone else.
    if (Math.random() > 0.2) return;
    const entry = pick(round.offered);
    const slot = Math.floor(Math.random() * (round.places + 1));
    const sent = await player.call(url, { type: "lock", turn: round.turn.number, entryId: entry.id, slot });
    if (sent.ok) say(player.name, `setzt "${entry.name}"`);
}

// Revier: whoever is on turn places on a free square, or walls in a square without moving. The server
// refuses what does not go, and the next second brings another try.
async function claim(player, gameId) {
    const url = `/api/revier/play/${gameId}`;
    if (player.seatedIn !== gameId) {
        const joined = await player.call(url, { type: "join", name: player.name });
        if (joined.ok) player.seatedIn = gameId;
        return;
    }
    const { data: view } = await player.call(url);
    const game = view?.game;
    if (!game || game.phase === "over" || game.turn.playerId !== view.you || Math.random() > 0.3) return;
    const turn = game.turn.number;
    const mine = game.pieces.filter((piece) => piece.owner === view.you);
    const piece = pick(mine);
    const sent = await player.call(
        url,
        game.phase === "placing"
            ? { type: "place", turn, cell: Math.floor(Math.random() * 49) }
            : { type: "move", turn, pieceId: piece.id, to: piece.at, side: pick(["n", "e", "s", "w"]) },
    );
    if (sent.ok) say(player.name, game.phase === "placing" ? "stellt eine Figur auf" : "baut eine Mauer");
}

// Unter dem Hammer: raise now and then, mostly by a little, while the money lasts.
async function bid(player, gameId) {
    const url = `/api/hammer/play/${gameId}`;
    if (player.seatedIn !== gameId) {
        const joined = await player.call(url, { type: "join", name: player.name });
        if (joined.ok) player.seatedIn = gameId;
        return;
    }
    const { data: view } = await player.call(url);
    if (view?.lot?.status !== "open" || view.lot.paused || !view.you || view.you.leading) return;
    const amount = view.minimum + pick([0, 0, 1, 4]);
    // The dearer it gets, the less anybody wants it.
    if (amount > view.you.money || Math.random() > 0.2 - amount / 500) return;
    const sent = await player.call(url, { type: "bid", number: view.lot.number, amount });
    if (sent.ok) say(player.name, `bietet ${amount} €`);
}

// Quizmaster: write a caption, and vote when it is this player's turn.
async function quiz(player) {
    const { data } = await player.call(`/api/play/${lobby}`);
    const round = data?.activeRound;
    if (!round) {
        // Between rounds, like everyone else: tap "I am ready".
        const me = data?.roster.find((member) => member.member_id === player.memberId);
        if (me && !me.ready && me.session_state !== "finished")
            await player.call(
                `/api/play/${lobby}`,
                {
                    commandId: randomUUID(),
                    memberId: me.member_id,
                    ready: true,
                    expectedRevision: me.session_revision,
                },
                "PATCH",
            );
        return;
    }
    if (round.phase === "captioning" && !data.submission && round.paused_remaining_seconds === null) {
        // Not all at once, and not at once.
        if (Math.random() > 0.25) return;
        const caption = pick([
            "Wenn der Montag zurückschlägt",
            "Ich war das nicht",
            "Kurz vor dem Gruppenfoto",
            "Das stand so nicht in der Anleitung",
            "Noch fünf Minuten, Mama",
        ]);
        const sent = await player.call(`/api/play/${lobby}/caption`, {
            commandId: randomUUID(),
            roundId: round.round_id,
            caption: `${caption} (${player.name})`,
        });
        if (sent.ok) say(player.name, "hat eine Bildunterschrift geschickt");
    }
    if (round.phase === "voting" && round.is_my_turn && !data.candidates[0]?.has_voted) {
        const others = data.candidates.filter((candidate) => !candidate.is_own);
        if (others.length === 0 || Math.random() > 0.4) return;
        const sent = await player.call(`/api/play/${lobby}/ballot`, {
            commandId: randomUUID(),
            expectedRevision: round.session_revision,
            candidateId: pick(others).candidate_id,
        });
        if (sent.ok) say(player.name, "hat abgestimmt");
    }
}

const players = [];
for (const name of NAMES.slice(0, amount)) {
    const call = phone(name);
    const joined = await call("/api/play/join", {
        commandId: randomUUID(),
        partyCode: lobby,
        nickname: name,
        expectedRevision: 0,
    }).catch(() => stop(`Unter ${base} antwortet nichts. Läuft "npm run dev"?`));
    if (joined.ok) players.push({ name, call, memberId: joined.data.member.member_id });
    else say(name, `konnte nicht beitreten (${joined.data?.error ?? joined.status})`);
}
if (players.length === 0) stop("Niemand ist beigetreten. Stimmt der Code, und läuft gerade keine Runde?");
console.log(`${players.length} Test-Mitspieler sind in Lobby ${lobby}. Beenden mit Strg+C.`);

let playing = "";
for (;;) {
    try {
        const { data } = await players[0].call(`/api/party-game/${lobby}`);
        const [kind, gameId] = (data?.key ?? "").split(":");
        if (data?.key !== playing) {
            playing = data?.key;
            if (kind === "duell") console.log("Duell: Einsätze trägt der Host ein, die Mitspieler schauen zu.");
        }
        for (const player of players) {
            if (kind === "zeit") await buzz(player, gameId);
            if (kind === "leitung") await ring(player, gameId);
            if (kind === "hammer") await bid(player, gameId);
            if (kind === "rangelei") await rank(player, gameId);
            if (kind === "revier") await claim(player, gameId);
            if (kind === "quizmaster") await quiz(player);
        }
    } catch {
        console.log("Keine Verbindung, neuer Versuch …");
    }
    await wait(1000);
}
