// Every game a Lobby can play, in the order the Host is offered them. A new game starts here:
// the type checker then points at what else it needs.
export const GAMES = {
    duell: {
        name: "Duell um die Geld",
        description: "Schätzen und setzen. Du führst das Geld, alle schauen auf den Fernseher.",
        minPlayers: 2,
        start: "Duell starten",
        resume: "Letztes Duell weiterspielen",
        idKey: "duelGameId",
        column: "duel_game_id",
    },
    zeit: {
        name: "Zeitauktion",
        description: "Wer den Buzzer am längsten hält, gewinnt die Runde.",
        minPlayers: 1,
        start: "Zeitauktion starten",
        resume: "Letzte Zeitauktion weiterspielen",
        idKey: "timeGameId",
        column: "time_game_id",
    },
    leitung: {
        name: "Heiße Leitung",
        description: "Begriffe unter Geldscheinen erraten. Wer durchkommt, darf antworten.",
        minPlayers: 1,
        start: "Leitung öffnen",
        resume: "Letzte Leitung weiterspielen",
        manage: "Themen verwalten",
        idKey: "callGameId",
        column: "call_game_id",
    },
    hammer: {
        name: "Unter dem Hammer",
        description: "Auf Gegenstände bieten, deren wahren Wert keiner kennt.",
        minPlayers: 1,
        start: "Auktion eröffnen",
        resume: "Letzte Auktion weiterspielen",
        manage: "Gegenstände verwalten",
        idKey: "hammerGameId",
        column: "hammer_game_id",
    },
    rangelei: {
        name: "Rangelei",
        description: "Reihum in eine Rangliste einsortieren. Daneben kostet ein Leben.",
        minPlayers: 1,
        start: "Rangelei starten",
        resume: "Letzte Rangelei weiterspielen",
        manage: "Listen verwalten",
        idKey: "rankGameId",
        column: "rank_game_id",
    },
    wall: {
        name: "Wall Go",
        description:
            "Figur ziehen, Mauer bauen, das größte Gebiet gewinnt. 2 bis 4 spielen am Handy, weitere schauen zu.",
        minPlayers: 2,
        start: "Wall Go starten",
        resume: "Letztes Wall Go weiterspielen",
        idKey: "wallGameId",
        column: "wall_game_id",
    },
} as const;

// Quizmaster lives in the Party itself; every game listed here has a record of its own.
export type RecordedKind = keyof typeof GAMES;
export const RECORDED_KINDS = Object.keys(GAMES) as RecordedKind[];
