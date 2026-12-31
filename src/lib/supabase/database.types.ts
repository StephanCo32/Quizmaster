import type { DuelState } from "@/lib/duel/game";
import type { TimeState } from "@/lib/zeit/game";
import type { GameKind } from "@/lib/party-game/types";
export type PartyProjection = {
    party_id: string;
    party_code: string;
    game_session_id: string;
    game_session_state: "setup" | "lobby" | "live" | "finished";
    revision: number;
    created_at: string;
    display_active: boolean;
};

export type DisplayPartyProjection = {
    party_code: string;
    game_session_id: string;
    game_session_state: "setup" | "lobby" | "live" | "finished";
    session_revision: number;
};

export type DisplayMemberProjection = {
    member_id: string;
    nickname: string;
    color: string;
    score: number;
    ready: boolean;
};

export type CreatePartyResult = {
    party_id: string;
    party_code: string;
    game_session_id: string;
    revision: number;
};

export type PictureCaptionTemplate = {
    template_id: string;
    name: string;
    picture_url: string;
    official_caption: string | null;
    revision: number;
    created_at: string;
    updated_at: string;
};

export type PartyMemberProjection = {
    member_id: string;
    party_id: string;
    nickname: string;
    color: string;
    score: number;
    ready: boolean;
    access_status: "joined" | "removed";
    game_session_id: string;
    party_code?: string;
    session_state?: "setup" | "lobby" | "live" | "finished";
    joining_open?: boolean;
    session_revision: number;
};

export type LobbyCommandResult = {
    game_session_id: string;
    session_revision: number;
};

export type PictureCaptionRound = {
    round_id: string;
    round_position: number;
    state: "pending" | "active" | "completed";
    template_id: string | null;
    name: string | null;
    picture_url: string | null;
    official_caption: string | null;
    captioning_seconds: number;
    voting_seconds: number;
    caption_grapheme_limit: number;
    phase: "captioning" | "voting" | "revealing" | "results" | null;
    captioning_deadline: string | null;
    paused_remaining_seconds: number | null;
    turn_deadline: string | null;
    turn_paused_remaining_seconds: number | null;
    current_turn_nickname: string | null;
    eligible_voter_count: number;
    awaiting_reveal: boolean;
    game_session_id: string;
    session_revision: number;
};

export type ActivePictureCaptionRound = {
    round_id: string;
    official_caption: string | null;
    phase: "captioning" | "voting" | "revealing" | "results" | null;
    captioning_deadline: string | null;
    paused_remaining_seconds: number | null;
    turn_deadline: string | null;
    turn_paused_remaining_seconds: number | null;
    is_my_turn?: boolean;
    current_turn_nickname?: string | null;
    current_turn_color?: string | null;
    caption_grapheme_limit: number;
    game_session_id: string;
    session_revision: number;
};

export type HostPictureCaptionTemplate = Pick<PictureCaptionTemplate, "template_id" | "name" | "official_caption" | "revision">;

export type PictureCaptionSubmission = {
    submission_id: string;
    member_id: string;
    nickname: string;
    caption: string;
    submitted_at: string;
    updated_at: string;
    game_session_id: string;
    session_revision: number;
};

export type PictureCaptionCompletion = {
    eligible_count: number;
    submission_count: number;
    game_session_id: string;
    session_revision: number;
};

export type HostPictureCaptionCompletion = PictureCaptionCompletion & { missing_nicknames: string[] | null; missing_colors: string[] | null };

export type PictureCaptionCandidate = {
    candidate_id: string;
    letter: string;
    is_own: boolean;
    own_color: string;
    has_voted: boolean;
    game_session_id: string;
    session_revision: number;
};

export type DisplayPictureCaptionCandidate = {
    candidate_id: string;
    letter: string;
    caption: string;
    voter_colors: string[] | null;
    game_session_id: string;
    session_revision: number;
};
export type HostPictureCaptionBallot = { candidate_id: string; caption: string; display_position: number; points: number; voter_nickname: string | null; game_session_id: string; session_revision: number };
export type PictureCaptionResult = { caption: string; points: number; is_leader: boolean; is_official: boolean | null; author_nicknames: string[] | null; author_colors: string[] | null; game_session_id: string; session_revision: number };
export type PictureCaptionRevealCandidate = { candidate_id: string; letter: string; caption: string; is_official: boolean | null; revealed: boolean; author_nicknames: string[] | null; author_colors: string[] | null; voter_nicknames: string[] | null; voter_colors: string[] | null; game_session_id: string; session_revision: number };
export type HostPictureCaptionRevealCandidate = Omit<PictureCaptionRevealCandidate, "is_official"> & { is_official: boolean };

export type AdvancedRound = { gameSessionId: string; revision: number } | null;

export type PlayerPartySnapshot = {
    canonicalCode: string;
    roster: PartyMemberProjection[];
    activeRound: ActivePictureCaptionRound | null;
    submission: { caption: string } | null;
    candidates: PictureCaptionCandidate[];
};

export type DisplayPartySnapshot = {
    canonicalCode: string;
    party: DisplayPartyProjection;
    roster: DisplayMemberProjection[];
    activeRound: ActivePictureCaptionRound | null;
    completion: PictureCaptionCompletion | null;
    candidates: DisplayPictureCaptionCandidate[];
    revealCandidates: PictureCaptionRevealCandidate[];
    results: PictureCaptionResult[];
    bestCaptions?: BestCaption[];
};

export type BestCaption = { caption: string; points: number; author_nicknames: string[] };

export type HostPartySnapshot = {
    party: PartyProjection;
    roster: PartyMemberProjection[];
    rounds: PictureCaptionRound[];
    templates: HostPictureCaptionTemplate[];
    submissions: PictureCaptionSubmission[];
    completion: HostPictureCaptionCompletion | null;
    ballots: HostPictureCaptionBallot[];
    revealCandidates: HostPictureCaptionRevealCandidate[];
};

export type DuelQuestionRow = {
    id: string;
    host_id: string;
    prompt: string;
    answer: string;
    unit: string;
    hints: string[];
    category: string;
    explanation: string;
    source: string;
    played_at: string | null;
    created_at: string;
};

export type DuelGameRow = {
    id: string;
    host_id: string;
    title: string;
    state: DuelState;
    revision: number;
    created_at: string;
};

export type TimeGameRow = {
    id: string;
    host_id: string;
    title: string;
    state: TimeState;
    revision: number;
    created_at: string;
};

export type PartyGameRow = {
    party_id: string;
    kind: GameKind | null;
    duel_game_id: string | null;
    time_game_id: string | null;
    call_game_id: string | null;
    hammer_game_id: string | null;
    rank_game_id: string | null;
    wall_game_id: string | null;
    revision: number;
    ceremony: boolean;
};

export type ClientErrorRow = {
    id: number;
    created_at: string;
    kind: "error" | "request" | "connection";
    page: string;
    device: string;
    message: string;
};

export type CallTopicRow = {
    id: string;
    host_id: string;
    title: string;
    terms: string[];
    source: string;
    played_at: string | null;
    created_at: string;
};

export type CallGameRow = {
    id: string;
    host_id: string;
    title: string;
    state: import("@/lib/leitung/game").CallState;
    revision: number;
    created_at: string;
};

export type HammerItemRow = {
    id: string;
    host_id: string;
    title: string;
    description: string;
    picture: string;
    stars: number;
    ratings: number;
    value: number;
    source: string;
    played_at: string | null;
    created_at: string;
};

export type HammerGameRow = {
    id: string;
    host_id: string;
    title: string;
    state: import("@/lib/hammer/game").HammerState;
    revision: number;
    created_at: string;
};

export type RankListRow = {
    id: string;
    host_id: string;
    title: string;
    top: string;
    bottom: string;
    unit: string;
    source: string;
    entries: import("@/lib/rangelei/game").Entry[];
    played_at: string | null;
    created_at: string;
};

export type RankGameRow = {
    id: string;
    host_id: string;
    title: string;
    state: import("@/lib/rangelei/game").RangeleiState;
    revision: number;
    created_at: string;
};

export type WallGameRow = {
    id: string;
    // Null for a round opened from a phone; that one has a code instead.
    host_id: string | null;
    code: string | null;
    title: string;
    state: import("@/lib/wall/game").WallState;
    revision: number;
    created_at: string;
};

export type Database = {
    public: {
        Tables: {
            duel_questions: {
                Row: DuelQuestionRow;
                Insert: Omit<DuelQuestionRow, "id" | "created_at" | "played_at">;
                Update: Partial<Omit<DuelQuestionRow, "id" | "created_at">>;
                Relationships: [];
            };
            duel_categories: {
                Row: { host_id: string; name: string };
                Insert: { host_id: string; name: string };
                Update: { name?: string };
                Relationships: [];
            };
            duel_games: {
                Row: DuelGameRow;
                Insert: Pick<DuelGameRow, "host_id" | "title" | "state">;
                Update: Partial<Pick<DuelGameRow, "title" | "state" | "revision">>;
                Relationships: [];
            };
            parties: {
                Row: { id: string; host_id: string; code: string };
                Insert: never;
                Update: never;
                Relationships: [];
            };
            party_members: {
                Row: { player_id: string; party_id: string; nickname: string; access_status: string; created_at: string };
                Insert: never;
                Update: never;
                Relationships: [];
            };
            party_games: {
                Row: PartyGameRow;
                Insert: PartyGameRow;
                Update: Partial<PartyGameRow>;
                Relationships: [];
            };
            greetings: {
                Row: { name: string; content: unknown; until: string | null };
                Insert: { name: string; content: unknown; until?: string | null };
                Update: never;
                Relationships: [];
            };
            greeting_photos: {
                Row: { id: number; data: string; position: string; whole: boolean };
                Insert: { data: string; position?: string; whole?: boolean };
                Update: never;
                Relationships: [];
            };
            client_errors: {
                Row: ClientErrorRow;
                Insert: Omit<ClientErrorRow, "id">;
                Update: never;
                Relationships: [];
            };
            call_topics: {
                Row: CallTopicRow;
                Insert: Pick<CallTopicRow, "host_id" | "title" | "terms" | "source">;
                Update: Partial<Pick<CallTopicRow, "title" | "terms" | "source" | "played_at">>;
                Relationships: [];
            };
            rank_lists: {
                Row: RankListRow;
                Insert: Omit<RankListRow, "id" | "played_at" | "created_at">;
                Update: Partial<Omit<RankListRow, "id" | "host_id" | "created_at">>;
                Relationships: [];
            };
            rank_games: {
                Row: RankGameRow;
                Insert: Pick<RankGameRow, "host_id" | "title" | "state">;
                Update: Partial<Pick<RankGameRow, "title" | "state" | "revision">>;
                Relationships: [];
            };
            wall_games: {
                Row: WallGameRow;
                Insert: Pick<WallGameRow, "host_id" | "title" | "state"> & Partial<Pick<WallGameRow, "code">>;
                Update: Partial<Pick<WallGameRow, "title" | "state" | "revision">>;
                Relationships: [];
            };
            hammer_items: {
                Row: HammerItemRow;
                Insert: Omit<HammerItemRow, "id" | "played_at" | "created_at">;
                Update: Partial<Omit<HammerItemRow, "id" | "host_id" | "created_at">>;
                Relationships: [];
            };
            hammer_games: {
                Row: HammerGameRow;
                Insert: Pick<HammerGameRow, "host_id" | "title" | "state">;
                Update: Partial<Pick<HammerGameRow, "title" | "state" | "revision">>;
                Relationships: [];
            };
            call_games: {
                Row: CallGameRow;
                Insert: Pick<CallGameRow, "host_id" | "title" | "state">;
                Update: Partial<Pick<CallGameRow, "title" | "state" | "revision">>;
                Relationships: [];
            };
            time_games: {
                Row: TimeGameRow;
                Insert: Pick<TimeGameRow, "host_id" | "title" | "state">;
                Update: Partial<Pick<TimeGameRow, "title" | "state" | "revision">>;
                Relationships: [];
            };
        };
        Views: Record<string, never>;
        Functions: {
            create_party: {
                Args: {
                    p_host_id: string;
                    p_command_id: string;
                    p_expected_revision: number;
                };
                Returns: CreatePartyResult[];
            };
            host_parties_projection: {
                Args: { p_host_id: string };
                Returns: PartyProjection[];
            };
            host_party_projection: {
                Args: { p_host_id: string; p_party_id: string };
                Returns: PartyProjection[];
            };
            authorize_display_session: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_display_session_id: string }; Returns: { party_code: string; game_session_id: string; session_revision: number }[] };
            revoke_display_session: { Args: { p_host_id: string; p_party_id: string }; Returns: boolean };
            display_party_projection: { Args: { p_display_session_id: string; p_party_code: string }; Returns: DisplayPartyProjection[] };
            display_party_canonical_code: { Args: { p_display_session_id: string; p_party_code: string }; Returns: string };
            display_party_lobby_projection: { Args: { p_display_session_id: string; p_party_code: string }; Returns: DisplayMemberProjection[] };
            ensure_content_admin: { Args: { p_user_id: string }; Returns: boolean };
            content_admin_check: { Args: { p_user_id: string }; Returns: boolean };
            grant_content_admin: { Args: { p_actor_id: string; p_target_id: string }; Returns: boolean };
            revoke_content_admin: { Args: { p_actor_id: string; p_target_id: string }; Returns: boolean };
            content_admin_roles_projection: { Args: { p_admin_id: string }; Returns: { user_id: string }[] };
            create_picture_caption_template: {
                Args: { p_admin_id: string; p_command_id: string; p_name: string; p_picture_url: string; p_official_caption: string | null };
                Returns: PictureCaptionTemplate[];
            };
            update_picture_caption_template: {
                Args: { p_admin_id: string; p_command_id: string; p_template_id: string; p_name: string; p_picture_url: string; p_official_caption: string | null; p_expected_revision: number };
                Returns: PictureCaptionTemplate[];
            };
            delete_picture_caption_template: {
                Args: { p_admin_id: string; p_command_id: string; p_template_id: string; p_expected_revision: number };
                Returns: boolean;
            };
            picture_caption_templates_projection: { Args: { p_admin_id: string }; Returns: PictureCaptionTemplate[] };
            picture_urls_in_use: { Args: Record<PropertyKey, never>; Returns: string[] };
            picture_caption_template_by_id: { Args: { p_template_id: string }; Returns: { template_id: string; picture_url: string }[] };
            open_party_lobby: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            set_party_joining: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number; p_joining_open: boolean }; Returns: LobbyCommandResult[] };
            set_party_member_access: { Args: { p_host_id: string; p_party_id: string; p_member_id: string; p_command_id: string; p_expected_revision: number; p_access_status: string }; Returns: LobbyCommandResult[] };
            rotate_party_code: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: (LobbyCommandResult & { party_code: string })[] };
            player_party_canonical_code: { Args: { p_player_id: string; p_party_code: string }; Returns: string };
            join_party: { Args: { p_player_id: string; p_party_code: string; p_nickname: string; p_command_id: string; p_expected_revision: number }; Returns: PartyMemberProjection[] };
            change_party_member_nickname: { Args: { p_player_id: string; p_member_id: string; p_command_id: string; p_nickname: string; p_expected_revision: number }; Returns: PartyMemberProjection[] };
            set_party_member_ready: { Args: { p_player_id: string; p_member_id: string; p_command_id: string; p_ready: boolean; p_expected_revision: number }; Returns: PartyMemberProjection[] };
            player_party_lobby_projection: { Args: { p_player_id: string; p_party_code: string }; Returns: PartyMemberProjection[] };
            host_party_lobby_projection: { Args: { p_host_id: string; p_party_id: string }; Returns: PartyMemberProjection[] };
            party_lobby_status: { Args: { p_party_code: string }; Returns: { party_code: string; session_state: string; joining_open: boolean; session_revision: number }[] };
            host_picture_caption_rounds_projection: { Args: { p_host_id: string; p_party_id: string }; Returns: PictureCaptionRound[] };
            host_picture_caption_template_catalog: { Args: { p_host_id: string; p_party_id: string }; Returns: HostPictureCaptionTemplate[] };
            mutate_picture_caption_round: { Args: { p_host_id: string; p_party_id: string; p_round_id: string | null; p_command_id: string; p_expected_revision: number; p_action: string; p_template_id: string | null; p_position: number | null; p_captioning_seconds: number | null; p_voting_seconds: number | null; p_caption_grapheme_limit: number | null }; Returns: LobbyCommandResult[] };
            start_picture_caption_session: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: (LobbyCommandResult & { round_id: string; captioning_deadline: string })[] };
            start_next_picture_caption_round: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: (LobbyCommandResult & { round_id: string; captioning_deadline: string })[] };
            set_picture_caption_paused: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number; p_paused: boolean }; Returns: LobbyCommandResult[] };
            player_picture_caption_round_projection: { Args: { p_player_id: string; p_party_code: string }; Returns: ActivePictureCaptionRound[] };
            display_picture_caption_round_projection: { Args: { p_display_session_id: string; p_party_code: string }; Returns: ActivePictureCaptionRound[] };
            host_picture_caption_round_picture: { Args: { p_host_id: string; p_party_id: string; p_round_id: string }; Returns: string | null };
            player_picture_caption_round_picture: { Args: { p_player_id: string; p_party_code: string; p_round_id: string }; Returns: string | null };
            display_picture_caption_round_picture: { Args: { p_display_session_id: string; p_party_code: string; p_round_id: string }; Returns: string | null };
            submit_picture_caption: { Args: { p_player_id: string; p_party_code: string; p_command_id: string; p_round_id: string; p_caption: string }; Returns: (LobbyCommandResult & { affects_players: boolean })[] };
            player_party_snapshot: { Args: { p_player_id: string; p_party_code: string }; Returns: (PlayerPartySnapshot & { advanced: AdvancedRound }) | null };
            session_best_captions: { Args: { p_game_session_id: string }; Returns: BestCaption[] };
            display_party_snapshot: { Args: { p_display_session_id: string; p_party_code: string }; Returns: (DisplayPartySnapshot & { advanced: AdvancedRound }) | null };
            host_party_snapshot: { Args: { p_host_id: string; p_party_id: string }; Returns: HostPartySnapshot | null };
            player_picture_caption_submission_projection: { Args: { p_player_id: string; p_party_code: string }; Returns: { caption: string; submitted_at: string; updated_at: string; game_session_id: string; session_revision: number }[] };
            host_picture_caption_submissions_projection: { Args: { p_host_id: string; p_party_id: string }; Returns: PictureCaptionSubmission[] };
            remove_picture_caption_submission: { Args: { p_host_id: string; p_party_id: string; p_submission_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            host_picture_caption_completion_projection: { Args: { p_host_id: string; p_party_id: string }; Returns: HostPictureCaptionCompletion[] };
            display_picture_caption_completion_projection: { Args: { p_display_session_id: string; p_party_code: string }; Returns: PictureCaptionCompletion[] };
            close_picture_captioning: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number; p_confirm_missing: boolean }; Returns: LobbyCommandResult[] };
            player_picture_caption_candidates_projection: { Args: { p_player_id: string; p_party_code: string }; Returns: PictureCaptionCandidate[] };
            cast_picture_caption_ballot: { Args: { p_player_id: string; p_party_code: string; p_command_id: string; p_expected_revision: number; p_candidate_id: string }; Returns: LobbyCommandResult[] };
            host_picture_caption_ballots_projection: { Args: { p_host_id: string; p_party_id: string }; Returns: HostPictureCaptionBallot[] };
            display_picture_caption_candidates_projection: { Args: { p_display_session_id: string; p_party_code: string }; Returns: DisplayPictureCaptionCandidate[] };
            force_skip_picture_caption_turn: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            reveal_picture_caption_candidate: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number; p_candidate_id: string }; Returns: LobbyCommandResult[] };
            host_picture_caption_reveal_projection: { Args: { p_host_id: string; p_party_id: string }; Returns: HostPictureCaptionRevealCandidate[] };
            display_picture_caption_reveal_projection: { Args: { p_display_session_id: string; p_party_code: string }; Returns: PictureCaptionRevealCandidate[] };
            player_picture_caption_reveal_projection: { Args: { p_player_id: string; p_party_code: string }; Returns: PictureCaptionRevealCandidate[] };
            start_picture_caption_reveal: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            continue_picture_caption_round: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            resolve_picture_caption_deadline: { Args: { p_game_session_id: string }; Returns: number | null };
            player_picture_caption_results_projection: { Args: { p_player_id: string; p_party_code: string }; Returns: PictureCaptionResult[] };
            display_picture_caption_results_projection: { Args: { p_display_session_id: string; p_party_code: string }; Returns: PictureCaptionResult[] };
            finish_game_session: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            close_party: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            adjust_party_score: { Args: { p_host_id: string; p_party_id: string; p_member_id: string; p_command_id: string; p_expected_revision: number; p_delta: number }; Returns: LobbyCommandResult[] };
            create_successor_game_session: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: LobbyCommandResult[] };
            delete_party: { Args: { p_host_id: string; p_party_id: string; p_command_id: string; p_expected_revision: number }; Returns: boolean };
        };
        Enums: Record<string, never>;
        CompositeTypes: Record<string, never>;
    };
};