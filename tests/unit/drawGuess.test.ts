import { describe, expect, it } from 'vitest';
import {
  createInitialRoomState,
  dispatchRoomAction,
  joinRoomAsGuest,
  sanitizeRoomSnapshot,
} from '../../shared/roomEngine';

describe('Doodleverse Bonus Draw & Guess Mode', () => {
  it('stays locked until Doodleverse is completed, then hides secret word from guesser and syncs strokes', () => {
    let room = createInitialRoomState({
      roomId: 'room-dg-1',
      caseNumber: 'NINE99DG',
      hostName: 'Leo',
      seed: 12345,
      now: 1000,
    });
    const joinRes = joinRoomAsGuest(room, 'Birthday VIP', 'amy', 1001);
    expect(joinRes.ok).toBe(true);
    if (!joinRes.ok) return;
    room = joinRes.state;

    // Locked initially before Doodleverse is finished
    const lockedRes = dispatchRoomAction(room, 'host', {
      roomId: 'room-dg-1',
      actionId: 'act-1',
      expectedVersion: room.publicState.version,
      type: 'DOODLE_BONUS_ENTER',
      payload: {},
    });
    expect(lockedRes.ok).toBe(false);

    // Mark doodle completed directly to test bonus flow
    room = {
      ...room,
      publicState: {
        ...room.publicState,
        phase: 'hub',
        completedGames: ['basketball', 'doodle'],
        fragments: 2,
      },
    };

    const enterRes = dispatchRoomAction(room, 'host', {
      roomId: 'room-dg-1',
      actionId: 'act-2',
      expectedVersion: room.publicState.version,
      type: 'DOODLE_BONUS_ENTER',
      payload: {},
    });
    expect(enterRes.ok).toBe(true);
    if (!enterRes.ok) return;
    room = enterRes.state;
    expect(room.publicState.phase).toBe('doodle_bonus');

    // Host and guest vote same category
    const v1 = dispatchRoomAction(room, 'host', {
      roomId: 'room-dg-1',
      actionId: 'act-3',
      expectedVersion: room.publicState.version,
      type: 'DOODLE_BONUS_VOTE_CATEGORY',
      payload: { categoryId: 'animals' },
    });
    expect(v1.ok).toBe(true);
    if (!v1.ok) return;
    room = v1.state;
    expect(room.publicState.doodleBonus?.status).toBe('category_pick');

    const v2 = dispatchRoomAction(room, 'guest', {
      roomId: 'room-dg-1',
      actionId: 'act-4',
      expectedVersion: room.publicState.version,
      type: 'DOODLE_BONUS_VOTE_CATEGORY',
      payload: { categoryId: 'animals' },
    });
    expect(v2.ok).toBe(true);
    if (!v2.ok) return;
    room = v2.state;
    expect(room.publicState.doodleBonus?.status).toBe('drawing');

    const drawerSeat = room.publicState.doodleBonus!.drawerSeat;
    const guesserSeat = drawerSeat === 'host' ? 'guest' : 'host';

    const drawerSnap = sanitizeRoomSnapshot(room, drawerSeat);
    const guesserSnap = sanitizeRoomSnapshot(room, guesserSeat);

    expect(typeof drawerSnap.playerState.doodleBonusSecretWord).toBe('string');
    expect(drawerSnap.playerState.doodleBonusSecretWord!.length).toBeGreaterThan(0);
    // Secret word MUST NEVER be exposed to the guesser or publicState
    expect(guesserSnap.playerState.doodleBonusSecretWord).toBeNull();
    expect(guesserSnap.publicState.doodleBonus?.revealedWord).toBeNull();

    // Drawer draws a stroke -> visible on both snapshots
    const strokeRes = dispatchRoomAction(room, drawerSeat, {
      roomId: 'room-dg-1',
      actionId: 'act-5',
      expectedVersion: room.publicState.version,
      type: 'DOODLE_BONUS_STROKE',
      payload: {
        stroke: {
          color: '#1B1A38',
          size: 8,
          points: [
            [10, 10],
            [50, 50],
          ],
        },
      },
    });
    expect(strokeRes.ok).toBe(true);
    if (!strokeRes.ok) return;
    room = strokeRes.state;
    expect(sanitizeRoomSnapshot(room, guesserSeat).publicState.doodleBonus?.strokes).toHaveLength(1);

    // Guesser submits correct word -> solves round and awards +1 each
    const secret = room.privateState.doodleBonus!.secretWord!;
    const guessRes = dispatchRoomAction(room, guesserSeat, {
      roomId: 'room-dg-1',
      actionId: 'act-6',
      expectedVersion: room.publicState.version,
      type: 'DOODLE_BONUS_GUESS',
      payload: { text: secret.toLowerCase() },
    });
    expect(guessRes.ok).toBe(true);
    if (!guessRes.ok) return;
    room = guessRes.state;
    expect(room.publicState.doodleBonus?.status).toBe('round_result');
    expect(room.publicState.doodleBonus?.solvedBy).toBe(guesserSeat);
    expect(room.publicState.doodleBonus?.revealedWord).toBe(secret);
    expect(room.publicState.doodleBonus?.scores.host).toBe(1);
    expect(room.publicState.doodleBonus?.scores.guest).toBe(1);
  });
});
