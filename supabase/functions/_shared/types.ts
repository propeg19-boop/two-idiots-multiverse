export type Seat = 'host' | 'guest';
export type PlayerRole = 'leo' | 'birthday';
export type GameId = 'basketball' | 'doodle' | 'uno' | 'finale';
export type Phase =
  | 'lobby'
  | 'intro'
  | 'hub'
  | 'basketball'
  | 'doodle'
  | 'doodle_bonus'
  | 'uno'
  | 'finale';
export type GameStage = 'waiting' | 'ready' | 'playing' | 'resolving' | 'completed' | 'paused';
export type AvatarId =
  | 'jake'
  | 'amy'
  | 'terry'
  | 'boyle'
  | 'rosa'
  | 'holt'
  | 'gina'
  | 'detective-leo'
  | 'detective-her'
  | 'cheddar-fan'
  | 'cosmic-nerd';

export interface RoomPlayerPublic {
  seat: Seat;
  role: PlayerRole;
  displayName: string;
  avatarId: AvatarId;
  ready: boolean;
  online: boolean;
  lastSeenAt: number;
}

// ==========================================
// GAME 1: JIMMY JAB BASKETBALL
// ==========================================
export interface TrajectoryPoint {
  x: number;
  y: number;
}

export interface BasketballShot {
  id: string;
  shooter: Seat;
  angleRad: number;
  power: number;
  scored: boolean;
  swish: boolean;
  trajectory: TrajectoryPoint[];
  reaction: string;
  timestamp: number;
}

export interface BasketballPublicState {
  stage: GameStage;
  starter: Seat;
  currentTurn: Seat;
  shotsTaken: { host: number; guest: number };
  scores: { host: number; guest: number };
  streaks: { host: number; guest: number };
  suddenDeathRound: number;
  maxShotsPerPlayer: number;
  lastShot: BasketballShot | null;
  shotHistory: BasketballShot[];
  winner: Seat | 'draw' | null;
  ackedResult: { host: boolean; guest: boolean };
}

// ==========================================
// GAME 2: DOODLEVERSE
// ==========================================
export type DoodleRoundNumber = 1 | 2 | 3;
export type DoodleCategoryChoice = 'mix' | 'everyday' | 'b99' | 'hp' | 'us';

export interface DoodlePrompt {
  round: DoodleRoundNumber;
  category: string;
  prompt: string;
  durationSec: number;
}

export interface DoodleRevealItem {
  round: DoodleRoundNumber;
  category: string;
  prompt: string;
  drawings: { host: string | null; guest: string | null };
  labels: { host: string; guest: string };
  submittedAt: { host: number | null; guest: number | null };
}

export interface DoodlePublicState {
  stage: GameStage;
  currentRound: DoodleRoundNumber;
  roundStatus: 'setup' | 'drawing' | 'reveal' | 'gallery';
  selectedCategoryChoice: DoodleCategoryChoice;
  selectedDurationSec: number;
  setupReady: { host: boolean; guest: boolean };
  currentPrompt: DoodlePrompt;
  roundStartedAt: number;
  roundDeadlineAt: number;
  submitted: { host: boolean; guest: boolean };
  reveals: DoodleRevealItem[];
  ackedReveal: { host: boolean; guest: boolean };
  ackedResult: { host: boolean; guest: boolean };
}

export interface DoodleBonusStroke {
  color: string;
  size: number;
  points: Array<[number, number]>;
}

export interface DoodleBonusGuess {
  id: string;
  seat: Seat;
  text: string;
  correct: boolean;
  timestamp: number;
}

export interface DoodleBonusPublicState {
  round: number;
  status: 'category_pick' | 'drawing' | 'round_result';
  drawerSeat: Seat;
  categoryVotes: { host: string | null; guest: string | null };
  selectedCategory: string | null;
  wordHint: string;
  revealedWord: string | null;
  roundStartedAt: number | null;
  roundDeadlineAt: number | null;
  strokes: DoodleBonusStroke[];
  guesses: DoodleBonusGuess[];
  solvedBy: Seat | null;
  scores: { host: number; guest: number };
}

// ==========================================
// GAME 3: UNO NO MERCY + SURPRISE ENGINE
// ==========================================
export type UnoColor = 'red' | 'yellow' | 'green' | 'blue';
export type UnoCardColor = UnoColor | 'wild';

export type UnoCardValue =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'discard_all'
  | 'skip_everyone'
  | 'draw4'
  | 'wild_reverse_draw4'
  | 'wild_color_roulette'
  | 'wild_draw6'
  | 'wild_draw10'
  | 'birthday_vip_power';

export interface UnoCard {
  id: string;
  color: UnoCardColor;
  value: UnoCardValue;
}

export type SurpriseEventType =
  | 'cheddar_intervention'
  | 'captains_orders'
  | 'accio_plus10'
  | 'birthday_tax'
  | 'amys_binder'
  | 'vindication'
  | 'executive_order_99';

export interface SurpriseEventOverlay {
  id: string;
  type: SurpriseEventType;
  title: string;
  headline: string;
  subtext: string;
  prop: 'cheddar' | 'holt' | 'wand' | 'binder' | 'tax' | 'siren';
  affectedSeat: Seat;
  triggeredAt: number;
}

export interface UnoPublicState {
  stage: GameStage;
  currentTurn: Seat;
  direction: 1 | -1;
  topDiscard: UnoCard;
  activeColor: UnoColor;
  pendingDrawCount: number;
  lastPenaltyValue: number;
  pendingColorChoiceBy: Seat | null;
  pendingRouletteBy: Seat | null;
  mustPlayDrawnCardId: string | null;
  rouletteRevealedCards: UnoCard[];
  handCounts: { host: number; guest: number };
  unoVulnerableSeat: Seat | null;
  unoVulnerableUntil: number | null;
  unoCalled: { host: boolean; guest: boolean };
  eliminatedSeat: Seat | null;
  winner: Seat | null;
  winReason: string | null;
  drawPileCount: number;
  discardPileCount: number;
  lastActionText: string;
  lastSurpriseEvent: SurpriseEventOverlay | null;
  turnCount: number;
  ackedResult: { host: boolean; guest: boolean };
}

export interface UnoPrivatePlayerState {
  hand: UnoCard[];
  playableCardIds: string[];
}

// ==========================================
// FINALE: UNIVERSE 99
// ==========================================
export interface FinalePublicState {
  stage: GameStage;
  beatIndex: number;
  letterRequired: boolean;
  letterUnlocked: boolean;
  letterBackupOpened?: boolean;
  unlockAttempts: number;
  songPlayTriggeredAt: number | null;
  songPlaying: boolean;
  creditsCompleted: boolean;
  hostRecovered: boolean;
}

// ==========================================
// ROOT STATE & ACTIONS
// ==========================================
export interface PublicRoomState {
  roomId: string;
  caseNumber: string;
  version: number;
  phase: Phase;
  players: {
    host: RoomPlayerPublic | null;
    guest: RoomPlayerPublic | null;
  };
  introAck: { host: boolean; guest: boolean };
  completedGames: GameId[];
  skippedGames: GameId[];
  fragments: number;
  pauseRequest: {
    requestedBy: Seat | null;
    reason: string | null;
  };
  skipRequest: {
    requestedBy: Seat | null;
    targetGame: GameId | null;
    ackedByHost: boolean;
    ackedByGuest: boolean;
  };
  basketball: BasketballPublicState | null;
  doodle: DoodlePublicState | null;
  doodleBonus: DoodleBonusPublicState | null;
  uno: UnoPublicState | null;
  finale: FinalePublicState | null;
  lastNotification: string | null;
  updatedAt: number;
}

export interface PlayerPrivateState {
  seat: Seat;
  uno: UnoPrivatePlayerState | null;
  doodleBonusSecretWord?: string | null;
}

export interface RoomSnapshot {
  publicState: PublicRoomState;
  playerState: PlayerPrivateState;
}

export type GameActionType =
  | 'SET_PROFILE'
  | 'SET_READY'
  | 'START_ADVENTURE'
  | 'ACK_INTRO'
  | 'ENTER_GAME'
  | 'PAUSE_TOGGLE'
  | 'REQUEST_SKIP_STAGE'
  | 'ACK_SKIP_STAGE'
  // Basketball
  | 'BASKETBALL_SHOOT'
  | 'BASKETBALL_ACK_RESULT'
  // Doodleverse
  | 'DOODLE_CONFIGURE'
  | 'DOODLE_START'
  | 'DOODLE_SUBMIT'
  | 'DOODLE_ADVANCE_DEADLINE'
  | 'DOODLE_ACK_REVEAL'
  | 'DOODLE_ACK_RESULT'
  // Doodleverse Bonus: Draw & Guess
  | 'DOODLE_BONUS_ENTER'
  | 'DOODLE_BONUS_VOTE_CATEGORY'
  | 'DOODLE_BONUS_STROKE'
  | 'DOODLE_BONUS_UNDO'
  | 'DOODLE_BONUS_CLEAR'
  | 'DOODLE_BONUS_GUESS'
  | 'DOODLE_BONUS_TIMEOUT'
  | 'DOODLE_BONUS_NEXT_ROUND'
  | 'DOODLE_BONUS_EXIT'
  // UNO
  | 'UNO_PLAY_CARD'
  | 'UNO_DRAW_CARD'
  | 'UNO_CHOOSE_COLOR'
  | 'UNO_ROULETTE_COLOR'
  | 'UNO_CALL_UNO'
  | 'UNO_CATCH_UNO'
  | 'UNO_ACK_RESULT'
  // Finale
  | 'FINALE_ADVANCE_BEAT'
  | 'FINALE_UNLOCK_LETTER'
  | 'FINALE_HOST_BYPASS_LETTER'
  | 'FINALE_TOGGLE_SONG'
  | 'FINALE_COMPLETE_CREDITS'
  | 'RETURN_TO_HUB';

export interface ActionEnvelope<P = Record<string, unknown>> {
  roomId: string;
  actionId: string;
  expectedVersion: number;
  type: GameActionType;
  payload: P;
}

export interface ActionResponse {
  status: 'ok' | 'duplicate' | 'error';
  version: number;
  errorCode?: string;
  message?: string;
  snapshot?: RoomSnapshot;
}
