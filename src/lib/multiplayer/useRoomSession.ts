import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AvatarId, GameActionType, RoomSnapshot } from '@shared/types';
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
  const versionRef = useRef<number>(1);
  const actionQueueRef = useRef<Promise<unknown>>(Promise.resolve());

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
  }, [sessionRoomId, sessionRecoveryToken, sessionCaseNumber, transport]);

  // Realtime subscription
  useEffect(() => {
    if (!session) return;
    return transport.subscribe(
      session,
      (snap) => {
        setSnapshot((prev) => {
          if (prev && snap.publicState.version < prev.publicState.version) {
            return prev;
          }
          versionRef.current = snap.publicState.version;
          return snap;
        });
      },
      setConnectionStatus
    );
  }, [session, transport]);

  const createRoom = useCallback(
    async (displayName: string, avatarId?: AvatarId) => {
      setLoading(true);
      setError(null);
      try {
        const res = await transport.createRoom(displayName, avatarId);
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

  const dispatchAction = useCallback(
    async (type: GameActionType, payload: Record<string, unknown> = {}) => {
      if (!session) return null;
      const runSerialized = async () => {
        const actionId = generateUuid();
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

        // If stale version occurred due to simultaneous update, refetch fresh snapshot and retry up to twice
        for (let retry = 0; retry < 2 && res.status === 'error' && res.errorCode === 'STALE_VERSION' && res.snapshot; retry++) {
          setSnapshot(res.snapshot);
          versionRef.current = res.snapshot.publicState.version;
          res = await attempt(res.snapshot.publicState.version);
        }

        if (res.snapshot) {
          versionRef.current = res.snapshot.publicState.version;
          setSnapshot(res.snapshot);
        }
        if (res.status === 'error') {
          setError(res.message || res.errorCode || 'Action rejected.');
          return res;
        }
        setError(null);
        return res;
      };

      const nextPromise = actionQueueRef.current.then(runSerialized, runSerialized);
      actionQueueRef.current = nextPromise;
      return nextPromise;
    },
    [session, transport]
  );

  const leaveRoom = useCallback(() => {
    writeStoredSession(null);
    setSession(null);
    setSnapshot(null);
    setError(null);
  }, []);

  const clearError = useCallback(() => setError(null), []);

  return {
    mode: transport.mode,
    session,
    snapshot,
    connectionStatus,
    loading,
    error,
    clearError,
    createRoom,
    joinRoom,
    dispatchAction,
    leaveRoom,
  };
}
