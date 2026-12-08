import { describe, expect, it } from 'vitest';
import {
  createInitialRoomState,
  dispatchRoomAction,
  isGameUnlocked,
  joinRoomAsGuest,
  sanitizeRoomSnapshot,
} from '../../shared/roomEngine';

describe('Authoritative Room Engine & Security Boundaries', () => {
  it('enforces max 2 players, stale version checks, and sequential universe unlocking', () => {
    const room0 = createInitialRoomState({
      roomId: 'room-1',
      caseNumber: 'NINE9988',
      hostName: 'Leo',
      seed: 1234,
    });

    const joinGuest = joinRoomAsGuest(room0, 'Her');
    expect(joinGuest.ok).toBe(true);
    if (!joinGuest.ok) return;
    let room = joinGuest.state;

    // 3rd player rejected
    const third = joinRoomAsGuest(room, 'Scully');
    expect(third.ok).toBe(false);
    if (!third.ok) expect(third.errorCode).toBe('ROOM_FULL');

    // Stale version rejected
    const stale = dispatchRoomAction(room, 'host', {
      roomId: 'room-1',
      actionId: 'a-stale',
      expectedVersion: 1,
      type: 'SET_READY',
      payload: { ready: true },
    });
    expect(stale.ok).toBe(false);
    if (!stale.ok) expect(stale.errorCode).toBe('STALE_VERSION');

    // Both ready -> auto-transitions to intro
    const r1 = dispatchRoomAction(room, 'host', {
      roomId: 'room-1',
      actionId: 'a1',
      expectedVersion: room.publicState.version,
      type: 'SET_READY',
      payload: { ready: true },
    });
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    room = r1.state;

    const r2 = dispatchRoomAction(room, 'guest', {
      roomId: 'room-1',
      actionId: 'a2',
      expectedVersion: room.publicState.version,
      type: 'SET_READY',
      payload: { ready: true },
    });
    expect(r2.ok).toBe(true);
    if (!r2.ok) return;
    room = r2.state;
    expect(room.publicState.phase).toBe('intro');

    // Both ack intro -> hub
    const i1 = dispatchRoomAction(room, 'host', {
      roomId: 'room-1',
      actionId: 'a3',
      expectedVersion: room.publicState.version,
      type: 'ACK_INTRO',
      payload: {},
    });
    if (!i1.ok) throw new Error(i1.message);
    room = i1.state;
    const i2 = dispatchRoomAction(room, 'guest', {
      roomId: 'room-1',
      actionId: 'a4',
      expectedVersion: room.publicState.version,
      type: 'ACK_INTRO',
      payload: {},
    });
    if (!i2.ok) throw new Error(i2.message);
    room = i2.state;
    expect(room.publicState.phase).toBe('hub');
    expect(isGameUnlocked(room.publicState, 'basketball')).toBe(true);
    expect(isGameUnlocked(room.publicState, 'doodle')).toBe(false);
    expect(isGameUnlocked(room.publicState, 'uno')).toBe(false);
    expect(isGameUnlocked(room.publicState, 'finale')).toBe(false);

    // Enter Basketball and test UNO sanitization later
    const enterB = dispatchRoomAction(room, 'host', {
      roomId: 'room-1',
      actionId: 'a5',
      expectedVersion: room.publicState.version,
      type: 'ENTER_GAME',
      payload: { gameId: 'basketball' },
    });
    if (!enterB.ok) throw new Error(enterB.message);
    room = enterB.state;
    expect(room.publicState.phase).toBe('basketball');

    // Mutual recovery skip awards fragment and unlocks Doodleverse
    const reqSkip = dispatchRoomAction(room, 'host', {
      roomId: 'room-1',
      actionId: 'a6',
      expectedVersion: room.publicState.version,
      type: 'REQUEST_SKIP_STAGE',
      payload: {},
    });
    if (!reqSkip.ok) throw new Error(reqSkip.message);
    room = reqSkip.state;

    const ackSkip = dispatchRoomAction(room, 'guest', {
      roomId: 'room-1',
      actionId: 'a7',
      expectedVersion: room.publicState.version,
      type: 'ACK_SKIP_STAGE',
      payload: { approve: true },
    });
    if (!ackSkip.ok) throw new Error(ackSkip.message);
    room = ackSkip.state;

    expect(room.publicState.phase).toBe('hub');
    expect(room.publicState.fragments).toBe(1);
    expect(isGameUnlocked(room.publicState, 'doodle')).toBe(true);

    // Snapshot sanitization checks
    const hostSnap = sanitizeRoomSnapshot(room, 'host');
    expect(JSON.stringify(hostSnap)).not.toContain('finaleSecretCode');
    expect(JSON.stringify(hostSnap)).not.toContain('NINE-NINE');
  });
});
