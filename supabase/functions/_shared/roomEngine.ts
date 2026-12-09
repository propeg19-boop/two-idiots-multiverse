import {
  applyBasketballShot,
  createInitialBasketballState,
} from './basketball/simulation.ts';
import type { DoodleInternalState } from './doodle/rounds.ts';
import {
  applyDoodleAckReveal,
  applyDoodleAdvanceDeadline,
  applyDoodleConfigure,
  applyDoodleStart,
  applyDoodleSubmit,
  createInitialDoodleState,
} from './doodle/rounds.ts';
import type { DoodleBonusInternalState } from './doodle/drawGuess.ts';
import {
  applyDoodleBonusAddStroke,
  applyDoodleBonusClearCanvas,
  applyDoodleBonusNextRound,
  applyDoodleBonusSubmitGuess,
  applyDoodleBonusTimeout,
  applyDoodleBonusUndoStroke,
  applyDoodleBonusVoteCategory,
  createInitialDoodleBonusState,
} from './doodle/drawGuess.ts';
import type { PersonalizationConfig } from './personalization.ts';
import { DEFAULT_PERSONALIZATION } from './personalization.ts';
import type {
  ActionEnvelope,
  AvatarId,
  BasketballPublicState,
  FinalePublicState,
  GameId,
  Phase,
  PlayerPrivateState,
  PublicRoomState,
  RoomPlayerPublic,
  RoomSnapshot,
  Seat,
  UnoColor,
} from './types.ts';
import { nextPrng } from './uno/deck.ts';
import type { UnoInternalState } from './uno/rules.ts';
import {
  applyUnoCallUno,
  applyUnoCatchUno,
  createInitialUnoState,
  sanitizeUnoPlayerState,
  sanitizeUnoPublicState,
} from './uno/rules.ts';
import { executeUnoActionWithSurprises } from './uno/surprises.ts';

export interface RoomPrivateState {
  seed: number;
  doodle: DoodleInternalState | null;
  doodleBonus: DoodleBonusInternalState | null;
  uno: UnoInternalState | null;
  finaleSecretCode: string;
}

export interface AuthoritativeRoomState {
  publicState: PublicRoomState;
  privateState: RoomPrivateState;
}

export interface DispatchOptions {
  now?: number;
  config?: PersonalizationConfig;
  disableUnoSurprises?: boolean;
}

export type DispatchResult =
  | { ok: true; state: AuthoritativeRoomState }
  | { ok: false; errorCode: string; message: string };

export function createInitialRoomState(params: {
  roomId: string;
  caseNumber: string;
  hostName: string;
  hostAvatar?: AvatarId;
  seed?: number;
  now?: number;
  config?: PersonalizationConfig;
  finaleSecretCode?: string;
}): AuthoritativeRoomState {
  const now = params.now ?? Date.now();
  const config = params.config ?? DEFAULT_PERSONALIZATION;
  const seed = params.seed ?? ((now ^ 0x5f3759df) >>> 0);

  const hostPlayer: RoomPlayerPublic = {
    seat: 'host',
    role: 'leo',
    displayName: params.hostName.trim() || config.players.host.defaultName,
    avatarId: params.hostAvatar ?? config.players.host.defaultAvatar,
    ready: false,
    online: true,
    lastSeenAt: now,
  };

  return {
    publicState: {
      roomId: params.roomId,
      caseNumber: params.caseNumber,
      version: 1,
      phase: 'lobby',
      players: {
        host: hostPlayer,
        guest: null,
      },
      introAck: { host: false, guest: false },
      completedGames: [],
      skippedGames: [],
      fragments: 0,
      pauseRequest: { requestedBy: null, reason: null },
      skipRequest: {
        requestedBy: null,
        targetGame: null,
        ackedByHost: false,
        ackedByGuest: false,
      },
      basketball: null,
      doodle: null,
      doodleBonus: null,
      uno: null,
      finale: null,
      lastNotification: 'Precinct initialized. Waiting for the other brain cell...',
      updatedAt: now,
    },
    privateState: {
      seed,
      doodle: null,
      doodleBonus: null,
      uno: null,
      finaleSecretCode: (params.finaleSecretCode ?? config.finale.defaultLocalLetterCode)
        .trim()
        .toUpperCase(),
    },
  };
}

export function joinRoomAsGuest(
  room: AuthoritativeRoomState,
  guestName: string,
  guestAvatar?: AvatarId,
  now: number = Date.now(),
  config: PersonalizationConfig = DEFAULT_PERSONALIZATION
): DispatchResult {
  if (room.publicState.players.guest !== null) {
    return {
      ok: false,
      errorCode: 'ROOM_FULL',
      message: 'This Precinct already has two authorized idiots. Third player rejected.',
    };
  }

  const guestPlayer: RoomPlayerPublic = {
    seat: 'guest',
    role: 'birthday',
    displayName: guestName.trim() || config.players.birthday.defaultName,
    avatarId: guestAvatar ?? config.players.birthday.defaultAvatar,
    ready: false,
    online: true,
    lastSeenAt: now,
  };

  return {
    ok: true,
    state: {
      ...room,
      publicState: {
        ...room.publicState,
        version: room.publicState.version + 1,
        players: {
          ...room.publicState.players,
          guest: guestPlayer,
        },
        lastNotification: `${guestPlayer.displayName} reported for duty!`,
        updatedAt: now,
      },
    },
  };
}

export function isGameUnlocked(publicState: PublicRoomState, gameId: GameId): boolean {
  const completed = new Set(publicState.completedGames);
  switch (gameId) {
    case 'basketball':
      return true;
    case 'doodle':
      return completed.has('basketball');
    case 'uno':
      return completed.has('doodle');
    case 'finale':
      return publicState.fragments >= 3;
  }
}

function awardFragmentForGame(publicState: PublicRoomState, gameId: GameId, skipped = false): PublicRoomState {
  const completed = publicState.completedGames.includes(gameId)
    ? publicState.completedGames
    : [...publicState.completedGames, gameId];
  const skippedGames =
    skipped && !publicState.skippedGames.includes(gameId)
      ? [...publicState.skippedGames, gameId]
      : publicState.skippedGames;
  const fragmentGames: GameId[] = ['basketball', 'doodle', 'uno'];
  const fragments = fragmentGames.filter((g) => completed.includes(g)).length;

  return {
    ...publicState,
    completedGames: completed,
    skippedGames,
    fragments,
    phase: 'hub',
    lastNotification:
      fragments >= 3
        ? 'ALL 3 REALITY FRAGMENTS COLLECTED! Universe 99 portal is now unlocked!'
        : `Reality Fragment 0${fragments} secured! Next universe unlocked.`,
  };
}

function bumpVersion(
  room: AuthoritativeRoomState,
  nextPublic: PublicRoomState,
  nextPrivate: RoomPrivateState = room.privateState,
  now: number = Date.now()
): AuthoritativeRoomState {
  return {
    publicState: {
      ...nextPublic,
      version: room.publicState.version + 1,
      updatedAt: now,
    },
    privateState: nextPrivate,
  };
}

export function dispatchRoomAction(
  room: AuthoritativeRoomState,
  seat: Seat,
  action: ActionEnvelope,
  options: DispatchOptions = {}
): DispatchResult {
  const now = options.now ?? Date.now();
  const config = options.config ?? DEFAULT_PERSONALIZATION;
  const pub = room.publicState;
  const priv = room.privateState;

  if (action.expectedVersion !== pub.version) {
    return {
      ok: false,
      errorCode: 'STALE_VERSION',
      message: `State version mismatch (expected ${action.expectedVersion}, actual ${pub.version}).`,
    };
  }

  switch (action.type) {
    case 'SET_PROFILE': {
      const player = pub.players[seat];
      if (!player) {
        return { ok: false, errorCode: 'PLAYER_NOT_FOUND', message: 'Seat not occupied.' };
      }
      const displayName =
        typeof action.payload.displayName === 'string' && action.payload.displayName.trim()
          ? action.payload.displayName.trim().slice(0, 24)
          : player.displayName;
      const validAvatars: AvatarId[] = [
        'jake',
        'amy',
        'terry',
        'boyle',
        'rosa',
        'holt',
        'gina',
        'detective-leo',
        'detective-her',
        'cheddar-fan',
        'cosmic-nerd',
      ];
      const avatarId =
        typeof action.payload.avatarId === 'string' &&
        validAvatars.includes(action.payload.avatarId as AvatarId)
          ? (action.payload.avatarId as AvatarId)
          : player.avatarId;

      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            players: {
              ...pub.players,
              [seat]: { ...player, displayName, avatarId, lastSeenAt: now },
            },
          },
          priv,
          now
        ),
      };
    }

    case 'SET_READY': {
      if (pub.phase !== 'lobby') {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Ready only applies in the lobby.' };
      }
      const player = pub.players[seat];
      if (!player) {
        return { ok: false, errorCode: 'PLAYER_NOT_FOUND', message: 'Seat not occupied.' };
      }
      const ready = typeof action.payload.ready === 'boolean' ? action.payload.ready : !player.ready;
      const updatedPlayers = {
        ...pub.players,
        [seat]: { ...player, ready, lastSeenAt: now },
      };

      const bothReady = Boolean(updatedPlayers.host?.ready && updatedPlayers.guest?.ready);
      const nextPhase: Phase = bothReady ? 'intro' : 'lobby';

      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            phase: nextPhase,
            players: updatedPlayers,
            introAck: { host: false, guest: false },
            lastNotification: bothReady
              ? 'Nine-Nine! Both detectives are ready. Opening briefing initiated.'
              : `${player.displayName} is ${ready ? 'ready' : 'not ready'}.`,
          },
          priv,
          now
        ),
      };
    }

    case 'START_ADVENTURE': {
      if (pub.phase !== 'lobby') {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Already started.' };
      }
      if (!pub.players.host?.ready || !pub.players.guest?.ready) {
        return { ok: false, errorCode: 'NOT_READY', message: 'Both players must mark ready first.' };
      }
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            phase: 'intro',
            introAck: { host: false, guest: false },
            lastNotification: 'Portal breach detected! Briefing started.',
          },
          priv,
          now
        ),
      };
    }

    case 'ACK_INTRO': {
      if (pub.phase !== 'intro') {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in intro sequence.' };
      }
      const introAck = { ...pub.introAck, [seat]: true };
      const bothAcked = introAck.host && introAck.guest;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            introAck,
            phase: bothAcked ? 'hub' : 'intro',
            lastNotification: bothAcked
              ? 'Entered Multiverse Hub. Select Universe 01: Jimmy Jab Basketball.'
              : `${pub.players[seat]?.displayName ?? seat} is ready to enter the Multiverse Hub.`,
          },
          priv,
          now
        ),
      };
    }

    case 'ENTER_GAME': {
      if (pub.phase !== 'hub') {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Must be in the Multiverse Hub.' };
      }
      const gameId = action.payload.gameId as GameId;
      if (!['basketball', 'doodle', 'uno', 'finale'].includes(gameId)) {
        return { ok: false, errorCode: 'INVALID_GAME', message: 'Unknown universe.' };
      }
      if (!isGameUnlocked(pub, gameId)) {
        return { ok: false, errorCode: 'UNIVERSE_LOCKED', message: 'Collect previous Reality Fragments first!' };
      }

      const r = nextPrng(priv.seed);
      const nextSeed = r.nextSeed;
      const forceReplay = action.payload.replay === true || pub.finale?.creditsCompleted === true;

      if (gameId === 'basketball') {
        const starter: Seat = r.value < 0.5 ? 'host' : 'guest';
        const reuseCompleted = !forceReplay && pub.basketball && pub.completedGames.includes('basketball') && pub.fragments < 3;
        const bball: BasketballPublicState = reuseCompleted
          ? pub.basketball!
          : createInitialBasketballState(starter);
        return {
          ok: true,
          state: bumpVersion(
            room,
            {
              ...pub,
              phase: 'basketball',
              basketball: bball,
              lastNotification: `Welcome to Jimmy Jab Basketball! ${starter === 'host' ? pub.players.host?.displayName : pub.players.guest?.displayName} shoots first.`,
            },
            { ...priv, seed: nextSeed },
            now
          ),
        };
      }

      if (gameId === 'doodle') {
        const reuseCompleted = !forceReplay && priv.doodle && pub.completedGames.includes('doodle') && pub.fragments < 3;
        const doodleInternal = reuseCompleted
          ? priv.doodle!
          : createInitialDoodleState(nextSeed, now, config);
        return {
          ok: true,
          state: bumpVersion(
            room,
            {
              ...pub,
              phase: 'doodle',
              doodle: doodleInternal.publicState,
              lastNotification: 'Criminal Sketch Department open. Pick category & time together!',
            },
            { ...priv, seed: nextSeed, doodle: doodleInternal },
            now
          ),
        };
      }

      if (gameId === 'uno') {
        const starter: Seat = r.value < 0.5 ? 'host' : 'guest';
        const reuseCompleted = !forceReplay && priv.uno && pub.completedGames.includes('uno') && pub.fragments < 3;
        const unoInternal = reuseCompleted
          ? priv.uno!
          : createInitialUnoState(nextSeed, starter, {
              disableSurprises: options.disableUnoSurprises,
            });
        return {
          ok: true,
          state: bumpVersion(
            room,
            {
              ...pub,
              phase: 'uno',
              uno: sanitizeUnoPublicState(unoInternal),
              lastNotification: 'UNO: No Mercy table ready. Official rules active!',
            },
            { ...priv, seed: nextSeed, uno: unoInternal },
            now
          ),
        };
      }

      // Finale: Universe 99
      const finaleState: FinalePublicState = pub.finale ?? {
        stage: 'playing',
        beatIndex: 0,
        letterRequired: config.finale.letterCodeEnabled,
        letterUnlocked: !config.finale.letterCodeEnabled,
        letterBackupOpened: false,
        unlockAttempts: 0,
        songPlayTriggeredAt: null,
        songPlaying: false,
        creditsCompleted: false,
        hostRecovered: false,
      };
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            phase: 'finale',
            finale: finaleState,
            lastNotification: 'Entered Universe 99 — Home.',
          },
          { ...priv, seed: nextSeed },
          now
        ),
      };
    }

    case 'PAUSE_TOGGLE': {
      const requested = pub.pauseRequest.requestedBy === seat ? null : seat;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            pauseRequest: {
              requestedBy: requested,
              reason: requested ? 'Paused by player' : null,
            },
            lastNotification: requested
              ? `${pub.players[seat]?.displayName ?? seat} paused the game.`
              : 'Adventure resumed!',
          },
          priv,
          now
        ),
      };
    }

    case 'REQUEST_SKIP_STAGE': {
      if (seat !== 'host') {
        return { ok: false, errorCode: 'HOST_ONLY', message: 'Only the host can initiate emergency stage recovery.' };
      }
      if (pub.phase !== 'basketball' && pub.phase !== 'doodle' && pub.phase !== 'uno') {
        return { ok: false, errorCode: 'NOT_SKIPPABLE', message: 'Nothing to skip in this screen.' };
      }
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            skipRequest: {
              requestedBy: 'host',
              targetGame: pub.phase,
              ackedByHost: true,
              ackedByGuest: false,
            },
            lastNotification: 'Host requested emergency recovery skip — awaiting partner confirmation.',
          },
          priv,
          now
        ),
      };
    }

    case 'ACK_SKIP_STAGE': {
      if (!pub.skipRequest.targetGame) {
        return { ok: false, errorCode: 'NO_SKIP_PENDING', message: 'No skip request pending.' };
      }
      const approve = action.payload.approve !== false;
      if (!approve) {
        return {
          ok: true,
          state: bumpVersion(
            room,
            {
              ...pub,
              skipRequest: {
                requestedBy: null,
                targetGame: null,
                ackedByHost: false,
                ackedByGuest: false,
              },
              lastNotification: 'Stage recovery cancelled.',
            },
            priv,
            now
          ),
        };
      }
      const ackedByHost = pub.skipRequest.ackedByHost || seat === 'host';
      const ackedByGuest = pub.skipRequest.ackedByGuest || seat === 'guest';
      if (ackedByHost && ackedByGuest) {
        const nextPub = awardFragmentForGame(
          {
            ...pub,
            skipRequest: {
              requestedBy: null,
              targetGame: null,
              ackedByHost: false,
              ackedByGuest: false,
            },
          },
          pub.skipRequest.targetGame,
          true
        );
        return { ok: true, state: bumpVersion(room, nextPub, priv, now) };
      }
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            skipRequest: { ...pub.skipRequest, ackedByHost, ackedByGuest },
          },
          priv,
          now
        ),
      };
    }

    // ==========================================================
    // GAME 1: BASKETBALL
    // ==========================================================
    case 'BASKETBALL_SHOOT': {
      if (pub.phase !== 'basketball' || !pub.basketball) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Basketball.' };
      }
      const angleRad = Number(action.payload.angleRad);
      const power = Number(action.payload.power);
      const res = applyBasketballShot(pub.basketball, seat, action.actionId, angleRad, power, now, config);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            basketball: res.state,
            lastNotification: res.state.lastShot?.reaction ?? pub.lastNotification,
          },
          priv,
          now
        ),
      };
    }

    case 'BASKETBALL_ACK_RESULT': {
      if (pub.phase !== 'basketball' || !pub.basketball || pub.basketball.stage !== 'completed') {
        return { ok: false, errorCode: 'GAME_NOT_COMPLETED', message: 'Finish the match first.' };
      }
      const acked = { ...pub.basketball.ackedResult, [seat]: true };
      let nextPub: PublicRoomState = {
        ...pub,
        basketball: { ...pub.basketball, ackedResult: acked },
      };
      if (acked.host && acked.guest) {
        nextPub = awardFragmentForGame(nextPub, 'basketball');
      }
      return { ok: true, state: bumpVersion(room, nextPub, priv, now) };
    }

    // ==========================================================
    // GAME 2: DOODLEVERSE
    // ==========================================================
    case 'DOODLE_CONFIGURE': {
      if (pub.phase !== 'doodle' || !priv.doodle) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Doodleverse.' };
      }
      const res = applyDoodleConfigure(priv.doodle, {
        categoryChoice: action.payload.categoryChoice as never,
        durationSec:
          typeof action.payload.durationSec === 'number' ? action.payload.durationSec : undefined,
      });
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodle: res.state.publicState,
            lastNotification: `${pub.players[seat]?.displayName ?? seat} updated Sketch Room settings.`,
          },
          { ...priv, doodle: res.state },
          now
        ),
      };
    }

    case 'DOODLE_START': {
      if (pub.phase !== 'doodle' || !priv.doodle) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Doodleverse.' };
      }
      const res = applyDoodleStart(priv.doodle, seat, now, config);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodle: res.state.publicState,
            lastNotification:
              res.state.publicState.roundStatus === 'drawing'
                ? 'Sketch timers started! Draw privately!'
                : `${pub.players[seat]?.displayName ?? seat} is ready to sketch.`,
          },
          { ...priv, doodle: res.state },
          now
        ),
      };
    }

    case 'DOODLE_SUBMIT': {
      if (pub.phase !== 'doodle' || !priv.doodle) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Doodleverse.' };
      }
      const imageDataUrl =
        typeof action.payload.imageDataUrl === 'string' ? action.payload.imageDataUrl : null;
      const res = applyDoodleSubmit(priv.doodle, seat, imageDataUrl, now, config);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodle: res.state.publicState,
            lastNotification:
              res.state.publicState.roundStatus === 'reveal'
                ? 'Evidence folder unsealed! Reviewing sketches...'
                : `${pub.players[seat]?.displayName ?? seat} submitted their sketch.`,
          },
          { ...priv, doodle: res.state },
          now
        ),
      };
    }

    case 'DOODLE_ADVANCE_DEADLINE': {
      if (pub.phase !== 'doodle' || !priv.doodle) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Doodleverse.' };
      }
      const res = applyDoodleAdvanceDeadline(priv.doodle, now, config);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodle: res.state.publicState,
            lastNotification: 'Time expired! Evidence folder unsealed.',
          },
          { ...priv, doodle: res.state },
          now
        ),
      };
    }

    case 'DOODLE_ACK_REVEAL': {
      if (pub.phase !== 'doodle' || !priv.doodle) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Doodleverse.' };
      }
      const res = applyDoodleAckReveal(priv.doodle, seat, now, config);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodle: res.state.publicState,
          },
          { ...priv, doodle: res.state },
          now
        ),
      };
    }

    case 'DOODLE_ACK_RESULT': {
      if (pub.phase !== 'doodle' || !priv.doodle || priv.doodle.publicState.stage !== 'completed') {
        return { ok: false, errorCode: 'GAME_NOT_COMPLETED', message: 'Complete all 3 rounds first.' };
      }
      const acked = { ...priv.doodle.publicState.ackedResult, [seat]: true };
      const updatedDoodle: DoodleInternalState = {
        ...priv.doodle,
        publicState: {
          ...priv.doodle.publicState,
          ackedResult: acked,
        },
      };
      let nextPub: PublicRoomState = {
        ...pub,
        doodle: updatedDoodle.publicState,
      };
      if (acked.host && acked.guest) {
        nextPub = awardFragmentForGame(nextPub, 'doodle');
      }
      return {
        ok: true,
        state: bumpVersion(room, nextPub, { ...priv, doodle: updatedDoodle }, now),
      };
    }

    // ==========================================================
    // GAME 2 BONUS: DRAW & GUESS
    // ==========================================================
    case 'DOODLE_BONUS_ENTER': {
      if (!pub.completedGames.includes('doodle')) {
        return {
          ok: false,
          errorCode: 'BONUS_LOCKED',
          message: 'Complete Doodleverse first to unlock Draw & Guess Bonus Mode!',
        };
      }
      const r = nextPrng(priv.seed);
      const bonusInternal =
        priv.doodleBonus ?? createInitialDoodleBonusState(r.nextSeed, r.value < 0.5 ? 'host' : 'guest');
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            phase: 'doodle_bonus',
            doodleBonus: bonusInternal.publicState,
            lastNotification: 'Bonus Mode Unlocked: Pick a Draw & Guess category together!',
          },
          { ...priv, seed: r.nextSeed, doodleBonus: bonusInternal },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_VOTE_CATEGORY': {
      if (pub.phase !== 'doodle_bonus' || !priv.doodleBonus) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Draw & Guess Bonus Mode.' };
      }
      const categoryId = String(action.payload.categoryId ?? '');
      const res = applyDoodleBonusVoteCategory(priv.doodleBonus, seat, categoryId, now);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodleBonus: res.state.publicState,
            lastNotification:
              res.state.publicState.status === 'drawing'
                ? `Category locked: ${res.state.publicState.selectedCategory}! Secret word sent only to ${pub.players[res.state.publicState.drawerSeat]?.displayName ?? res.state.publicState.drawerSeat}.`
                : `${pub.players[seat]?.displayName ?? seat} voted for a category.`,
          },
          { ...priv, doodleBonus: res.state },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_STROKE': {
      if (pub.phase !== 'doodle_bonus' || !priv.doodleBonus) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Draw & Guess Bonus Mode.' };
      }
      const res = applyDoodleBonusAddStroke(priv.doodleBonus, seat, action.payload.stroke);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          { ...pub, doodleBonus: res.state.publicState },
          { ...priv, doodleBonus: res.state },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_UNDO': {
      if (pub.phase !== 'doodle_bonus' || !priv.doodleBonus) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Draw & Guess Bonus Mode.' };
      }
      const res = applyDoodleBonusUndoStroke(priv.doodleBonus, seat);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          { ...pub, doodleBonus: res.state.publicState },
          { ...priv, doodleBonus: res.state },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_CLEAR': {
      if (pub.phase !== 'doodle_bonus' || !priv.doodleBonus) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Draw & Guess Bonus Mode.' };
      }
      const res = applyDoodleBonusClearCanvas(priv.doodleBonus, seat);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          { ...pub, doodleBonus: res.state.publicState },
          { ...priv, doodleBonus: res.state },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_GUESS': {
      if (pub.phase !== 'doodle_bonus' || !priv.doodleBonus) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Draw & Guess Bonus Mode.' };
      }
      const text = String(action.payload.text ?? '');
      const res = applyDoodleBonusSubmitGuess(priv.doodleBonus, seat, text, action.actionId, now);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodleBonus: res.state.publicState,
            lastNotification: res.state.publicState.solvedBy
              ? `SOLVED! ${pub.players[seat]?.displayName ?? seat} guessed "${res.state.publicState.revealedWord}"!`
              : pub.lastNotification,
          },
          { ...priv, doodleBonus: res.state },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_TIMEOUT': {
      if (pub.phase !== 'doodle_bonus' || !priv.doodleBonus) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Draw & Guess Bonus Mode.' };
      }
      const res = applyDoodleBonusTimeout(priv.doodleBonus, now);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodleBonus: res.state.publicState,
            lastNotification: `Time's up! The secret word was "${res.state.publicState.revealedWord}".`,
          },
          { ...priv, doodleBonus: res.state },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_NEXT_ROUND': {
      if (pub.phase !== 'doodle_bonus' || !priv.doodleBonus) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Draw & Guess Bonus Mode.' };
      }
      const res = applyDoodleBonusNextRound(priv.doodleBonus);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            doodleBonus: res.state.publicState,
            lastNotification: `Round ${res.state.publicState.round}: Roles swapped! Pick a category together.`,
          },
          { ...priv, doodleBonus: res.state },
          now
        ),
      };
    }

    case 'DOODLE_BONUS_EXIT': {
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            phase: 'hub',
            lastNotification: 'Returned to Multiverse Hub.',
          },
          priv,
          now
        ),
      };
    }

    // ==========================================================
    // GAME 3: UNO NO MERCY
    // ==========================================================
    case 'UNO_PLAY_CARD': {
      if (pub.phase !== 'uno' || !priv.uno) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in UNO: No Mercy.' };
      }
      const cardId = String(action.payload.cardId ?? '');
      const chosenColor = action.payload.chosenColor as UnoColor | undefined;
      const discardAllTopCardId =
        typeof action.payload.discardAllTopCardId === 'string'
          ? action.payload.discardAllTopCardId
          : undefined;
      const res = executeUnoActionWithSurprises(
        priv.uno,
        { type: 'UNO_PLAY_CARD', seat, cardId, chosenColor, discardAllTopCardId },
        now,
        config
      );
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            uno: sanitizeUnoPublicState(res.state),
            lastNotification: res.state.lastActionText,
          },
          { ...priv, uno: res.state },
          now
        ),
      };
    }

    case 'UNO_DRAW_CARD': {
      if (pub.phase !== 'uno' || !priv.uno) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in UNO: No Mercy.' };
      }
      const res = executeUnoActionWithSurprises(
        priv.uno,
        { type: 'UNO_DRAW_CARD', seat },
        now,
        config
      );
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            uno: sanitizeUnoPublicState(res.state),
            lastNotification: res.state.lastActionText,
          },
          { ...priv, uno: res.state },
          now
        ),
      };
    }

    case 'UNO_CHOOSE_COLOR': {
      if (pub.phase !== 'uno' || !priv.uno) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in UNO: No Mercy.' };
      }
      const color = action.payload.color as UnoColor;
      if (!['red', 'yellow', 'green', 'blue'].includes(color)) {
        return { ok: false, errorCode: 'INVALID_COLOR', message: 'Choose red, yellow, green, or blue.' };
      }
      const res = executeUnoActionWithSurprises(
        priv.uno,
        { type: 'UNO_CHOOSE_COLOR', seat, color },
        now,
        config
      );
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            uno: sanitizeUnoPublicState(res.state),
            lastNotification: res.state.lastActionText,
          },
          { ...priv, uno: res.state },
          now
        ),
      };
    }

    case 'UNO_ROULETTE_COLOR': {
      if (pub.phase !== 'uno' || !priv.uno) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in UNO: No Mercy.' };
      }
      const color = action.payload.color as UnoColor;
      if (!['red', 'yellow', 'green', 'blue'].includes(color)) {
        return { ok: false, errorCode: 'INVALID_COLOR', message: 'Choose red, yellow, green, or blue.' };
      }
      const res = executeUnoActionWithSurprises(
        priv.uno,
        { type: 'UNO_ROULETTE_COLOR', seat, color },
        now,
        config
      );
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            uno: sanitizeUnoPublicState(res.state),
            lastNotification: res.state.lastActionText,
          },
          { ...priv, uno: res.state },
          now
        ),
      };
    }

    case 'UNO_CALL_UNO': {
      if (pub.phase !== 'uno' || !priv.uno) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in UNO: No Mercy.' };
      }
      const res = applyUnoCallUno(priv.uno, seat);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            uno: sanitizeUnoPublicState(res.state),
            lastNotification: res.state.lastActionText,
          },
          { ...priv, uno: res.state },
          now
        ),
      };
    }

    case 'UNO_CATCH_UNO': {
      if (pub.phase !== 'uno' || !priv.uno) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in UNO: No Mercy.' };
      }
      const res = applyUnoCatchUno(priv.uno, seat, now);
      if (!res.ok) return res;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            uno: sanitizeUnoPublicState(res.state),
            lastNotification: res.state.lastActionText,
          },
          { ...priv, uno: res.state },
          now
        ),
      };
    }

    case 'UNO_ACK_RESULT': {
      if (pub.phase !== 'uno' || !priv.uno || priv.uno.stage !== 'completed') {
        return { ok: false, errorCode: 'GAME_NOT_COMPLETED', message: 'UNO hand is still in progress.' };
      }
      const acked = { ...priv.uno.ackedResult, [seat]: true };
      const updatedUno: UnoInternalState = { ...priv.uno, ackedResult: acked };
      let nextPub: PublicRoomState = {
        ...pub,
        uno: sanitizeUnoPublicState(updatedUno),
      };
      if (acked.host && acked.guest) {
        nextPub = awardFragmentForGame(nextPub, 'uno');
      }
      return {
        ok: true,
        state: bumpVersion(room, nextPub, { ...priv, uno: updatedUno }, now),
      };
    }

    // ==========================================================
    // UNIVERSE 99: FINALE
    // ==========================================================
    case 'FINALE_ADVANCE_BEAT': {
      if (pub.phase !== 'finale' || !pub.finale) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Universe 99.' };
      }
      const maxBeat = config.finale.dialogueBeats.length - 1;
      const nextBeat = Math.min(maxBeat, pub.finale.beatIndex + 1);
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            finale: { ...pub.finale, beatIndex: nextBeat },
          },
          priv,
          now
        ),
      };
    }

    case 'FINALE_UNLOCK_LETTER': {
      if (pub.phase !== 'finale' || !pub.finale) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Universe 99.' };
      }
      const code = String(action.payload.code ?? '').trim().toUpperCase();
      const backupCode = config.finale.backupLetterCode.trim().toUpperCase();
      const isBackupCode = Boolean(backupCode) && code === backupCode;
      if (!code || (code !== priv.finaleSecretCode && !isBackupCode)) {
        return {
          ok: false,
          errorCode: 'INVALID_LETTER_CODE',
          message: 'That secret code does not match the handwritten letter.',
        };
      }
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            finale: {
              ...pub.finale,
              letterUnlocked: true,
              letterBackupOpened: isBackupCode || Boolean(pub.finale.letterBackupOpened),
              unlockAttempts: pub.finale.unlockAttempts + 1,
            },
            lastNotification: isBackupCode
              ? 'Backup plan activated! Birthday letter opened on screen.'
              : 'Wax seal broken. Finale keepsakes unlocked.',
          },
          priv,
          now
        ),
      };
    }

    case 'FINALE_HOST_BYPASS_LETTER': {
      if (seat !== 'host') {
        return { ok: false, errorCode: 'HOST_ONLY', message: 'Only the host can use recovery unlock.' };
      }
      if (pub.phase !== 'finale' || !pub.finale) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Universe 99.' };
      }
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            finale: {
              ...pub.finale,
              letterUnlocked: true,
              hostRecovered: true,
            },
            lastNotification: 'Host unlocked the digital letter fallback.',
          },
          priv,
          now
        ),
      };
    }

    case 'FINALE_TOGGLE_SONG': {
      if (pub.phase !== 'finale' || !pub.finale) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Universe 99.' };
      }
      const playing = typeof action.payload.playing === 'boolean' ? action.payload.playing : !pub.finale.songPlaying;
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            finale: {
              ...pub.finale,
              songPlaying: playing,
              songPlayTriggeredAt: playing ? now : pub.finale.songPlayTriggeredAt,
            },
          },
          priv,
          now
        ),
      };
    }

    case 'FINALE_COMPLETE_CREDITS': {
      if (pub.phase !== 'finale' || !pub.finale) {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Not in Universe 99.' };
      }
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            finale: {
              ...pub.finale,
              stage: 'completed',
              creditsCompleted: true,
            },
          },
          priv,
          now
        ),
      };
    }

    case 'RETURN_TO_HUB': {
      if (pub.phase !== 'finale' && pub.phase !== 'basketball' && pub.phase !== 'doodle' && pub.phase !== 'uno') {
        return { ok: false, errorCode: 'INVALID_PHASE', message: 'Already in the Multiverse Hub.' };
      }
      return {
        ok: true,
        state: bumpVersion(
          room,
          {
            ...pub,
            phase: 'hub',
            lastNotification: 'Returned to the Living Multiverse Map. Every completed level is replayable!',
          },
          priv,
          now
        ),
      };
    }

    default:
      return { ok: false, errorCode: 'UNKNOWN_ACTION', message: 'Unsupported action type.' };
  }
}

/**
 * Produces a strictly sanitized snapshot for a single player seat.
 * Never exposes opponent's UNO hand, deck order, surprise flags, or finale secret code.
 */
export function sanitizeRoomSnapshot(
  room: AuthoritativeRoomState,
  seat: Seat
): RoomSnapshot {
  const bonus = room.privateState.doodleBonus;
  const isBonusDrawer =
    bonus !== null &&
    bonus.publicState.status === 'drawing' &&
    bonus.publicState.drawerSeat === seat;

  const playerState: PlayerPrivateState = {
    seat,
    uno: room.privateState.uno ? sanitizeUnoPlayerState(room.privateState.uno, seat) : null,
    doodleBonusSecretWord: isBonusDrawer ? bonus.secretWord : null,
  };
  return {
    publicState: room.publicState,
    playerState,
  };
}
