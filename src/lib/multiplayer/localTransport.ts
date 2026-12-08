import type { ActionEnvelope, ActionResponse, AvatarId, RoomSnapshot } from '@shared/types';
import { generateUuid } from '../utils/uuid';
import type { JoinOrCreateResult, MultiplayerTransport, StoredSession } from './transport';

const USER_ID_KEY = 'multiverse_local_user_id_v1';

function getOrCreateLocalUserId(): string {
  const existing = window.localStorage.getItem(USER_ID_KEY);
  if (existing) return existing;
  const fresh = generateUuid();
  window.localStorage.setItem(USER_ID_KEY, fresh);
  return fresh;
}

async function parseLocalApiJson(res: Response): Promise<Record<string, unknown>> {
  const ct = res.headers.get('content-type') ?? '';
  if (!ct.includes('application/json')) {
    throw new Error(
      'Multiplayer backend not configured on Vercel yet. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel Environment Variables (and deploy Supabase migrations + game-action Edge Function), or test locally via npm run dev.'
    );
  }
  return (await res.json()) as Record<string, unknown>;
}

export class LocalServerTransport implements MultiplayerTransport {
  readonly mode = 'local-server' as const;

  async ensureUserId(): Promise<string> {
    return getOrCreateLocalUserId();
  }

  async createRoom(displayName: string, avatarId?: AvatarId): Promise<JoinOrCreateResult> {
    const userId = await this.ensureUserId();
    const res = await fetch('/api/local/rooms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userId}`,
      },
      body: JSON.stringify({ displayName, avatarId }),
    });
    const data = await parseLocalApiJson(res);
    if (!res.ok) {
      throw new Error(String(data.message || 'Failed to create precinct.'));
    }
    return {
      session: {
        roomId: String(data.roomId),
        caseNumber: String(data.caseNumber),
        seat: data.seat as JoinOrCreateResult['session']['seat'],
        userId: String(data.userId),
        recoveryToken: String(data.recoveryToken),
      },
      snapshot: data.snapshot as RoomSnapshot,
    };
  }

  async joinRoom(
    caseNumber: string,
    displayName: string,
    avatarId?: AvatarId
  ): Promise<JoinOrCreateResult> {
    const userId = await this.ensureUserId();
    const res = await fetch('/api/local/rooms/join', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userId}`,
      },
      body: JSON.stringify({ caseNumber, displayName, avatarId }),
    });
    const data = await parseLocalApiJson(res);
    if (!res.ok) {
      throw new Error(String(data.message || 'Failed to join case.'));
    }
    return {
      session: {
        roomId: String(data.roomId),
        caseNumber: String(data.caseNumber),
        seat: data.seat as JoinOrCreateResult['session']['seat'],
        userId: String(data.userId),
        recoveryToken: String(data.recoveryToken),
      },
      snapshot: data.snapshot as RoomSnapshot,
    };
  }

  async reclaimSeat(
    roomId: string,
    recoveryToken: string,
    caseNumber: string
  ): Promise<JoinOrCreateResult> {
    const userId = await this.ensureUserId();
    const res = await fetch('/api/local/rooms/reclaim', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userId}`,
      },
      body: JSON.stringify({ roomId, recoveryToken }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Could not reclaim seat.');
    }
    return {
      session: {
        roomId: data.roomId,
        caseNumber,
        seat: data.seat,
        userId: data.userId,
        recoveryToken: data.recoveryToken,
      },
      snapshot: data.snapshot,
    };
  }

  async fetchSnapshot(session: StoredSession): Promise<RoomSnapshot> {
    const res = await fetch(`/api/local/snapshot?roomId=${encodeURIComponent(session.roomId)}`, {
      headers: {
        Authorization: `Bearer ${session.userId}`,
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.message || 'Failed to load snapshot.');
    }
    return data as RoomSnapshot;
  }

  async sendAction(session: StoredSession, envelope: ActionEnvelope): Promise<ActionResponse> {
    const res = await fetch('/api/local/action', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.userId}`,
      },
      body: JSON.stringify(envelope),
    });
    const data = (await res.json()) as ActionResponse;
    return data;
  }

  subscribe(
    session: StoredSession,
    onSnapshot: (snap: RoomSnapshot) => void,
    onConnectionChange: (status: 'connected' | 'reconnecting' | 'disconnected') => void
  ): () => void {
    let closed = false;
    let source: EventSource | null = null;
    let retryTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const url = `/api/local/events?roomId=${encodeURIComponent(session.roomId)}&userId=${encodeURIComponent(session.userId)}`;
      source = new EventSource(url);

      source.addEventListener('open', () => {
        onConnectionChange('connected');
      });

      source.addEventListener('state', (evt) => {
        try {
          const parsed = JSON.parse((evt as MessageEvent).data) as RoomSnapshot;
          onSnapshot(parsed);
        } catch {
          // ignore malformed payload
        }
      });

      source.addEventListener('error', () => {
        onConnectionChange('reconnecting');
        source?.close();
        if (!closed) {
          retryTimer = window.setTimeout(() => {
            void this.fetchSnapshot(session).then(onSnapshot).catch(() => undefined);
            connect();
          }, 1500);
        }
      });
    };

    connect();

    return () => {
      closed = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      source?.close();
    };
  }
}
