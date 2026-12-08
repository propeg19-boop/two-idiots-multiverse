import type { ActionEnvelope, ActionResponse, AvatarId, RoomSnapshot, Seat } from '@shared/types';

export interface StoredSession {
  roomId: string;
  caseNumber: string;
  seat: Seat;
  userId: string;
  recoveryToken?: string;
}

export interface JoinOrCreateResult {
  session: StoredSession;
  snapshot: RoomSnapshot;
}

export interface MultiplayerTransport {
  readonly mode: 'supabase' | 'local-server';
  ensureUserId(): Promise<string>;
  createRoom(displayName: string, avatarId?: AvatarId): Promise<JoinOrCreateResult>;
  joinRoom(caseNumber: string, displayName: string, avatarId?: AvatarId): Promise<JoinOrCreateResult>;
  reclaimSeat(roomId: string, recoveryToken: string, caseNumber: string): Promise<JoinOrCreateResult>;
  fetchSnapshot(session: StoredSession): Promise<RoomSnapshot>;
  sendAction(session: StoredSession, envelope: ActionEnvelope): Promise<ActionResponse>;
  subscribe(
    session: StoredSession,
    onSnapshot: (snap: RoomSnapshot) => void,
    onConnectionChange: (status: 'connected' | 'reconnecting' | 'disconnected') => void
  ): () => void;
}
