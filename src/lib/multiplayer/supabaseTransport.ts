import type { ActionEnvelope, ActionResponse, AvatarId, PlayerPrivateState, PublicRoomState, RoomSnapshot } from '@shared/types';
import { getSupabaseClient } from '../supabase/client';
import type { JoinOrCreateResult, MultiplayerTransport, StoredSession } from './transport';

export class SupabaseTransport implements MultiplayerTransport {
  readonly mode = 'supabase' as const;

  private requireClient() {
    const client = getSupabaseClient();
    if (!client) throw new Error('Supabase client is not configured.');
    return client;
  }

  async ensureUserId(): Promise<string> {
    const supabase = this.requireClient();
    const { data: sessionData } = await supabase.auth.getSession();
    if (sessionData.session?.user) {
      return sessionData.session.user.id;
    }
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) {
      throw new Error(error?.message || 'Anonymous authentication failed.');
    }
    return data.user.id;
  }

  private async invokeFunction<T>(payload: Record<string, unknown>): Promise<T> {
    const supabase = this.requireClient();
    const { data, error } = await supabase.functions.invoke('game-action', {
      body: payload,
    });
    if (error) {
      // Extract structured JSON error message from Edge Function non-2xx responses if available
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.json === 'function') {
        try {
          const errBody = (await ctx.json()) as { message?: string; errorCode?: string };
          if (errBody?.message) {
            throw new Error(errBody.message);
          }
        } catch (inner) {
          if (inner instanceof Error && inner.message && inner.message !== error.message) {
            throw inner;
          }
        }
      }
      throw new Error(error.message || 'Server action failed.');
    }
    if (data?.errorCode && data?.status !== 'error') {
      throw new Error(data.message || data.errorCode);
    }
    return data as T;
  }

  async createRoom(displayName: string, avatarId?: AvatarId): Promise<JoinOrCreateResult> {
    await this.ensureUserId();
    const res = await this.invokeFunction<{
      roomId: string;
      caseNumber: string;
      seat: 'host' | 'guest';
      userId: string;
      recoveryToken: string;
      snapshot: RoomSnapshot;
    }>({
      op: 'create_room',
      displayName,
      avatarId,
    });
    return {
      session: {
        roomId: res.roomId,
        caseNumber: res.caseNumber,
        seat: res.seat,
        userId: res.userId,
        recoveryToken: res.recoveryToken,
      },
      snapshot: res.snapshot,
    };
  }

  async joinRoom(
    caseNumber: string,
    displayName: string,
    avatarId?: AvatarId
  ): Promise<JoinOrCreateResult> {
    await this.ensureUserId();
    const res = await this.invokeFunction<{
      roomId: string;
      caseNumber: string;
      seat: 'host' | 'guest';
      userId: string;
      recoveryToken?: string;
      snapshot: RoomSnapshot;
    }>({
      op: 'join_room',
      caseNumber,
      displayName,
      avatarId,
    });
    return {
      session: {
        roomId: res.roomId,
        caseNumber: res.caseNumber,
        seat: res.seat,
        userId: res.userId,
        recoveryToken: res.recoveryToken,
      },
      snapshot: res.snapshot,
    };
  }

  async reclaimSeat(
    roomId: string,
    recoveryToken: string,
    caseNumber: string
  ): Promise<JoinOrCreateResult> {
    await this.ensureUserId();
    const res = await this.invokeFunction<{
      roomId: string;
      seat: 'host' | 'guest';
      userId: string;
      recoveryToken: string;
      snapshot: RoomSnapshot;
    }>({
      op: 'reclaim_seat',
      roomId,
      recoveryToken,
    });
    return {
      session: {
        roomId: res.roomId,
        caseNumber,
        seat: res.seat,
        userId: res.userId,
        recoveryToken: res.recoveryToken,
      },
      snapshot: res.snapshot,
    };
  }

  async fetchSnapshot(session: StoredSession): Promise<RoomSnapshot> {
    const supabase = this.requireClient();
    const [{ data: pubData, error: pubErr }, { data: privData, error: privErr }] = await Promise.all([
      supabase.from('public_state').select('state').eq('room_id', session.roomId).single(),
      supabase
        .from('player_state')
        .select('state')
        .eq('room_id', session.roomId)
        .eq('user_id', session.userId)
        .single(),
    ]);

    if (pubErr || !pubData) {
      throw new Error(pubErr?.message || 'Unable to fetch room public state.');
    }
    if (privErr || !privData) {
      throw new Error(privErr?.message || 'Unable to fetch player private state.');
    }

    return {
      publicState: pubData.state as PublicRoomState,
      playerState: privData.state as PlayerPrivateState,
    };
  }

  async sendAction(session: StoredSession, envelope: ActionEnvelope): Promise<ActionResponse> {
    await this.ensureUserId();
    const res = await this.invokeFunction<ActionResponse>({
      op: 'action',
      roomId: session.roomId,
      envelope,
    });
    return res;
  }

  subscribe(
    session: StoredSession,
    onSnapshot: (snap: RoomSnapshot) => void,
    onConnectionChange: (status: 'connected' | 'reconnecting' | 'disconnected') => void
  ): () => void {
    const supabase = this.requireClient();
    const refetch = () => {
      void this.fetchSnapshot(session).then(onSnapshot).catch(() => undefined);
    };

    const channel = supabase
      .channel(`room:${session.roomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'public_state',
          filter: `room_id=eq.${session.roomId}`,
        },
        () => refetch()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'player_state',
          filter: `room_id=eq.${session.roomId}`,
        },
        () => refetch()
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          onConnectionChange('connected');
          refetch();
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          onConnectionChange('reconnecting');
        } else if (status === 'CLOSED') {
          onConnectionChange('disconnected');
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }
}
