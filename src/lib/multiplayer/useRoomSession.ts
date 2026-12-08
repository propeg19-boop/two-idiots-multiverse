import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PERSONALIZATION } from '@/config/personalization';
import {
  type AuthoritativeRoomState,
  createInitialRoomState,
  dispatchRoomAction,
  joinRoomAsGuest,
  sanitizeRoomSnapshot,
} from '@shared/roomEngine';
import type { AvatarId, GameActionType, RoomSnapshot, Seat } from '@shared/types';
import { isSupabaseConfigured } from '../supabase/client';
import { generateUuid } from '../utils/uuid';
import { LocalServerTransport } from './localTransport';
import { SupabaseTransport } from './supabaseTransport';
import type { MultiplayerTransport, StoredSession } from './transport';

const SESSION_STORAGE_KEY = 'multiverse_room_session_v1';

function createTransport(): MultiplayerTransport {
  const modeEnv = import.meta.env.VITE_MULTIPLAYER_MODE as string | undefined;
  if (modeEnv === 'local-server') return new LocalServerTransport();
  if (modeEnv === 'supabase' || (modeEnv !== 'local-server' && isSupabaseConfigured)) {
    return new SupabaseTransport();
  }
  return new LocalServerTransport();
}

function readStoredSession(): StoredSession | null {
  try {
    const raw = window.localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as StoredSession;
  } catch {
    return null;
  }
}

function writeStoredSession(session: StoredSession | null): void {
  try {
    if (!session) {
      window.localStorage.removeItem(SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function useRoomSession() {
  const transport = useMemo(() => createTransport(), []);
  const [session, setSession] = useState<StoredSession | null>(() => readStoredSession());
  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'reconnecting' | 'disconnected'>('connected');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [testMode, setTestMode] = useState(false);
  const testRoomRef = useRef<AuthoritativeRoomState | null>(null);
  const versionRef = useRef<number>(1);

  useEffect(() => {
    if (snapshot) {
      versionRef.current = snapshot.publicState.version;
    }
  }, [snapshot]);

  // Restore session on mount / refresh
  const sessionRoomId = session?.roomId;
  const sessionRecoveryToken = session?.recoveryToken;
  const sessionCaseNumber = session?.caseNumber;
  const sessionRef = useRef<StoredSession | null>(session);
  sessionRef.current = session;

  useEffect(() => {
    if (testMode) return;
    const activeSession = sessionRef.current;
    if (!activeSession || !sessionRoomId) return;
    let active = true;
    setLoading(true);
    transport
      .fetchSnapshot(activeSession)
      .then((snap) => {
        if (!active) return;
        setSnapshot(snap);
        setError(null);
      })
      .catch(async () => {
        if (!active) return;
        // Attempt recovery token reclaim if userId changed or expired
        if (sessionRecoveryToken && sessionCaseNumber) {
          try {
            const reclaimed = await transport.reclaimSeat(
              sessionRoomId,
              sessionRecoveryToken,
              sessionCaseNumber
            );
            if (!active) return;
            writeStoredSession(reclaimed.session);
            setSession(reclaimed.session);
            setSnapshot(reclaimed.snapshot);
            setError(null);
            return;
          } catch {
            // Fall through to clearing invalid session
          }
        }
        writeStoredSession(null);
        setSession(null);
        setSnapshot(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [sessionRoomId, sessionRecoveryToken, sessionCaseNumber, testMode, transport]);

  // Realtime subscription
  useEffect(() => {
    if (testMode || !session) return;
    return transport.subscribe(
      session,
      (snap) => {
        setSnapshot((prev) => {
          if (prev && snap.publicState.version < prev.publicState.version) {
            return prev;
          }
          return snap;
        });
      },
      setConnectionStatus
    );
  }, [session, testMode, transport]);

  const createRoom = useCallback(
    async (displayName: string, avatarId?: AvatarId) => {
      setLoading(true);
      setError(null);
      try {
        const res = await transport.createRoom(displayName, avatarId);
        testRoomRef.current = null;
        setTestMode(false);
        writeStoredSession(res.session);
        setSession(res.session);
        setSnapshot(res.snapshot);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not create precinct.');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [transport]
  );

  const joinRoom = useCallback(
    async (caseNumber: string, displayName: string, avatarId?: AvatarId) => {
      setLoading(true);
      setError(null);
      try {
        const res = await transport.joinRoom(caseNumber, displayName, avatarId);
        testRoomRef.current = null;
        setTestMode(false);
        writeStoredSession(res.session);
        setSession(res.session);
        setSnapshot(res.snapshot);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Could not join case.');
        throw err;
      } finally {
        setLoading(false);
      }
    },
    [transport]
  );

  const startTestMode = useCallback(() => {
    const roomId = generateUuid();
    let room = createInitialRoomState({
      roomId,
      caseNumber: 'TEST9999',
      hostName: PERSONALIZATION.players.host.defaultName,
      hostAvatar: PERSONALIZATION.players.host.defaultAvatar,
      config: PERSONALIZATION,
    });
    const joined = joinRoomAsGuest(
      room,
      PERSONALIZATION.players.birthday.defaultName,
      PERSONALIZATION.players.birthday.defaultAvatar,
      Date.now(),
      PERSONALIZATION
    );
    if (joined.ok) {
      room = joined.state;
    }
    testRoomRef.current = room;
    setTestMode(true);
    setError(null);
    setConnectionStatus('connected');
    setSession({
      roomId,
      caseNumber: 'TEST9999',
      seat: 'host',
      userId: 'test-host',
      recoveryToken: 'test-recovery',
    });
    setSnapshot(sanitizeRoomSnapshot(room, 'host'));
  }, []);

  const switchTestSeat = useCallback(
    (nextSeat: Seat) => {
      if (!testMode || !testRoomRef.current || !session) return;
      setSession({ ...session, seat: nextSeat, userId: `test-${nextSeat}` });
      setSnapshot(sanitizeRoomSnapshot(testRoomRef.current, nextSeat));
      setError(null);
    },
    [session, testMode]
  );

  const testJumpPhase = useCallback(
    (target: 'lobby' | 'hub' | 'basketball' | 'doodle' | 'doodle_bonus' | 'uno' | 'finale') => {
      if (!testMode || !testRoomRef.current || !session) return;
      let room = testRoomRef.current;
      const now = Date.now();

      if (target === 'lobby') {
        room = {
          ...room,
          publicState: {
            ...room.publicState,
            phase: 'lobby',
            version: room.publicState.version + 1,
            updatedAt: now,
          },
        };
      } else {
        const completed =
          target === 'hub'
            ? room.publicState.completedGames
            : target === 'basketball'
              ? ([] as typeof room.publicState.completedGames)
              : target === 'doodle'
                ? (['basketball'] as typeof room.publicState.completedGames)
                : target === 'doodle_bonus' || target === 'uno'
                  ? (['basketball', 'doodle'] as typeof room.publicState.completedGames)
                  : (['basketball', 'doodle', 'uno'] as typeof room.publicState.completedGames);

        room = {
          ...room,
          publicState: {
            ...room.publicState,
            phase: 'hub',
            completedGames: completed,
            fragments: completed.length,
            version: room.publicState.version + 1,
            updatedAt: now,
          },
        };

        if (target !== 'hub') {
          const actionType: GameActionType =
            target === 'doodle_bonus' ? 'DOODLE_BONUS_ENTER' : 'ENTER_GAME';
          const payload = target === 'doodle_bonus' ? {} : { gameId: target };
          const res = dispatchRoomAction(
            room,
            'host',
            {
              roomId: room.publicState.roomId,
              actionId: generateUuid(),
              expectedVersion: room.publicState.version,
              type: actionType,
              payload,
            },
            { now, config: PERSONALIZATION }
          );
          if (res.ok) {
            room = res.state;
          }
        }
      }

      testRoomRef.current = room;
      setSnapshot(sanitizeRoomSnapshot(room, session.seat));
      setError(null);
    },
    [session, testMode]
  );

  const dispatchAction = useCallback(
    async (type: GameActionType, payload: Record<string, unknown> = {}) => {
      if (!session) return null;
      const actionId = generateUuid();

      // Solo Test Mode executes the full authoritative engine locally in-memory
      if (testMode && testRoomRef.current) {
        const res = dispatchRoomAction(
          testRoomRef.current,
          session.seat,
          {
            roomId: session.roomId,
            actionId,
            expectedVersion: testRoomRef.current.publicState.version,
            type,
            payload,
          },
          { config: PERSONALIZATION }
        );
        if (res.ok) {
          testRoomRef.current = res.state;
          const snap = sanitizeRoomSnapshot(res.state, session.seat);
          setSnapshot(snap);
          setError(null);
          return { status: 'ok' as const, version: res.state.publicState.version, snapshot: snap };
        }
        setError(res.message || res.errorCode || 'Action rejected.');
        return {
          status: 'error' as const,
          version: testRoomRef.current.publicState.version,
          errorCode: res.errorCode,
          message: res.message,
        };
      }

      const attempt = async (expectedVersion: number) => {
        return transport.sendAction(session, {
          roomId: session.roomId,
          actionId,
          expectedVersion,
          type,
          payload,
        });
      };

      let res = await attempt(versionRef.current);

      // If stale version occurred due to simultaneous update, refetch fresh snapshot and retry once for non-turn actions
      if (res.status === 'error' && res.errorCode === 'STALE_VERSION' && res.snapshot) {
        setSnapshot(res.snapshot);
        versionRef.current = res.snapshot.publicState.version;
        res = await attempt(res.snapshot.publicState.version);
      }

      if (res.snapshot) {
        setSnapshot(res.snapshot);
      }
      if (res.status === 'error') {
        setError(res.message || res.errorCode || 'Action rejected.');
        return res;
      }
      setError(null);
      return res;
    },
    [session, testMode, transport]
  );

  const leaveRoom = useCallback(() => {
    writeStoredSession(null);
    testRoomRef.current = null;
    setTestMode(false);
    setSession(null);
    setSnapshot(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    mode: transport.mode,
    testMode,
    session,
    snapshot,
    connectionStatus,
    loading,
    error,
    clearError,
    createRoom,
    joinRoom,
    startTestMode,
    switchTestSeat,
    testJumpPhase,
    dispatchAction,
    leaveRoom,
  };
}
