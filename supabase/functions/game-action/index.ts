// Supabase Edge Function: game-action
// Deploy via: supabase functions deploy game-action
// Uses shared authoritative roomEngine logic with service_role DB locking.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import type { AuthoritativeRoomState } from '../_shared/roomEngine.ts';
import {
  createInitialRoomState,
  dispatchRoomAction,
  joinRoomAsGuest,
  sanitizeRoomSnapshot,
} from '../_shared/roomEngine.ts';
import type { ActionEnvelope, AvatarId, Seat } from '../_shared/types.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateCaseNumber(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = new Uint8Array(8);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => chars[b % chars.length]).join('');
}

function generateToken(): string {
  const arr = new Uint8Array(24);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = req.headers.get('apikey') ?? Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const finaleLetterCode = Deno.env.get('FINALE_LETTER_CODE') ?? undefined;

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ errorCode: 'UNAUTHORIZED', message: 'Missing auth token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify caller identity from JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData.user) {
      return new Response(JSON.stringify({ errorCode: 'UNAUTHORIZED', message: 'Invalid session' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const userId = userData.user.id;
    const admin = createClient(supabaseUrl, serviceKey);

    const body = await req.json();
    const op = body.op as string;

    // 1. CREATE ROOM
    if (op === 'create_room') {
      const roomId = crypto.randomUUID();
      const caseNumber = generateCaseNumber();
      const codeHash = await sha256Hex(caseNumber);
      const recoveryToken = generateToken();
      const recoveryHash = await sha256Hex(recoveryToken);

      const initial = createInitialRoomState({
        roomId,
        caseNumber,
        hostName: String(body.displayName ?? 'Leo'),
        hostAvatar: body.avatarId as AvatarId | undefined,
        finaleSecretCode: finaleLetterCode,
      });

      const hostSnapshot = sanitizeRoomSnapshot(initial, 'host');

      await admin.from('rooms').insert({
        id: roomId,
        code_hash: codeHash,
        case_number: caseNumber,
        phase: initial.publicState.phase,
        version: initial.publicState.version,
        fragments: 0,
      });

      await admin.from('room_players').insert({
        room_id: roomId,
        user_id: userId,
        seat: 'host',
        role: 'leo',
        display_name: initial.publicState.players.host!.displayName,
        avatar_id: initial.publicState.players.host!.avatarId,
        ready: false,
        recovery_hash: recoveryHash,
      });

      await admin.from('public_state').insert({
        room_id: roomId,
        version: initial.publicState.version,
        state: initial.publicState,
      });

      await admin.from('private_state').insert({
        room_id: roomId,
        version: initial.publicState.version,
        state: initial.privateState,
      });

      await admin.from('player_state').insert({
        room_id: roomId,
        user_id: userId,
        seat: 'host',
        version: initial.publicState.version,
        state: hostSnapshot.playerState,
      });

      return new Response(
        JSON.stringify({
          roomId,
          caseNumber,
          seat: 'host',
          userId,
          recoveryToken,
          snapshot: hostSnapshot,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 2. JOIN ROOM
    if (op === 'join_room') {
      const caseNumber = String(body.caseNumber ?? '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      const codeHash = await sha256Hex(caseNumber);

      const { data: roomRow } = await admin
        .from('rooms')
        .select('id, case_number, is_locked')
        .eq('code_hash', codeHash)
        .single();

      if (!roomRow) {
        return new Response(JSON.stringify({ errorCode: 'ROOM_NOT_FOUND', message: 'Case Number not found.' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: existingPlayer } = await admin
        .from('room_players')
        .select('seat')
        .eq('room_id', roomRow.id)
        .eq('user_id', userId)
        .maybeSingle();

      const { data: pubRow } = await admin.from('public_state').select('state').eq('room_id', roomRow.id).single();
      const { data: privRow } = await admin.from('private_state').select('state').eq('room_id', roomRow.id).single();

      const authRoom: AuthoritativeRoomState = {
        publicState: pubRow!.state,
        privateState: privRow!.state,
      };

      if (existingPlayer) {
        const seat = existingPlayer.seat as Seat;
        return new Response(
          JSON.stringify({
            roomId: roomRow.id,
            caseNumber: roomRow.case_number,
            seat,
            userId,
            snapshot: sanitizeRoomSnapshot(authRoom, seat),
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const joinRes = joinRoomAsGuest(
        authRoom,
        String(body.displayName ?? 'Birthday VIP'),
        body.avatarId as AvatarId | undefined
      );
      if (!joinRes.ok) {
        return new Response(JSON.stringify({ errorCode: joinRes.errorCode, message: joinRes.message }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const recoveryToken = generateToken();
      const recoveryHash = await sha256Hex(recoveryToken);

      await admin.from('room_players').insert({
        room_id: roomRow.id,
        user_id: userId,
        seat: 'guest',
        role: 'birthday',
        display_name: joinRes.state.publicState.players.guest!.displayName,
        avatar_id: joinRes.state.publicState.players.guest!.avatarId,
        ready: false,
        recovery_hash: recoveryHash,
      });

      await admin.from('rooms').update({ is_locked: true }).eq('id', roomRow.id);

      const { data: hostRow } = await admin
        .from('room_players')
        .select('user_id')
        .eq('room_id', roomRow.id)
        .eq('seat', 'host')
        .single();

      const hostSnap = sanitizeRoomSnapshot(joinRes.state, 'host');
      const guestSnap = sanitizeRoomSnapshot(joinRes.state, 'guest');

      await admin.rpc('commit_room_transition', {
        p_room_id: roomRow.id,
        p_action_id: crypto.randomUUID(),
        p_actor_user_id: userId,
        p_expected_version: authRoom.publicState.version,
        p_action_type: 'JOIN_ROOM',
        p_new_version: joinRes.state.publicState.version,
        p_phase: joinRes.state.publicState.phase,
        p_fragments: joinRes.state.publicState.fragments,
        p_public_state: joinRes.state.publicState,
        p_private_state: joinRes.state.privateState,
        p_host_user_id: hostRow!.user_id,
        p_host_state: hostSnap.playerState,
        p_guest_user_id: userId,
        p_guest_state: guestSnap.playerState,
      });

      return new Response(
        JSON.stringify({
          roomId: roomRow.id,
          caseNumber: roomRow.case_number,
          seat: 'guest',
          userId,
          recoveryToken,
          snapshot: guestSnap,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 3. RECLAIM SEAT
    if (op === 'reclaim_seat') {
      const roomId = String(body.roomId ?? '');
      const recoveryHash = await sha256Hex(String(body.recoveryToken ?? ''));
      const { data: playerRow } = await admin
        .from('room_players')
        .select('seat, user_id')
        .eq('room_id', roomId)
        .eq('recovery_hash', recoveryHash)
        .maybeSingle();

      if (!playerRow) {
        return new Response(JSON.stringify({ errorCode: 'INVALID_RECOVERY_TOKEN', message: 'Invalid recovery token.' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const nextToken = generateToken();
      const nextHash = await sha256Hex(nextToken);

      await admin
        .from('room_players')
        .update({ user_id: userId, recovery_hash: nextHash, last_seen_at: new Date().toISOString() })
        .eq('room_id', roomId)
        .eq('seat', playerRow.seat);

      await admin
        .from('player_state')
        .update({ user_id: userId })
        .eq('room_id', roomId)
        .eq('seat', playerRow.seat);

      const { data: pubRow } = await admin.from('public_state').select('state').eq('room_id', roomId).single();
      const { data: privRow } = await admin.from('private_state').select('state').eq('room_id', roomId).single();
      const snap = sanitizeRoomSnapshot(
        { publicState: pubRow!.state, privateState: privRow!.state },
        playerRow.seat as Seat
      );

      return new Response(
        JSON.stringify({ roomId, seat: playerRow.seat, userId, recoveryToken: nextToken, snapshot: snap }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // 4. DISPATCH ACTION
    if (op === 'action') {
      const envelope = body.envelope as ActionEnvelope;
      const { data: members } = await admin
        .from('room_players')
        .select('seat, user_id')
        .eq('room_id', envelope.roomId);

      const actor = members?.find((m) => m.user_id === userId);
      if (!actor) {
        return new Response(JSON.stringify({ status: 'error', errorCode: 'FORBIDDEN', message: 'Not a room member.' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const seat = actor.seat as Seat;

      const { data: pubRow } = await admin.from('public_state').select('state').eq('room_id', envelope.roomId).single();
      const { data: privRow } = await admin.from('private_state').select('state').eq('room_id', envelope.roomId).single();
      const authRoom: AuthoritativeRoomState = {
        publicState: pubRow!.state,
        privateState: privRow!.state,
      };

      const res = dispatchRoomAction(authRoom, seat, envelope);
      if (!res.ok) {
        return new Response(
          JSON.stringify({
            status: 'error',
            version: authRoom.publicState.version,
            errorCode: res.errorCode,
            message: res.message,
            snapshot: sanitizeRoomSnapshot(authRoom, seat),
          }),
          { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const hostMember = members?.find((m) => m.seat === 'host');
      const guestMember = members?.find((m) => m.seat === 'guest');
      const hostSnap = sanitizeRoomSnapshot(res.state, 'host');
      const guestSnap = sanitizeRoomSnapshot(res.state, 'guest');

      const { data: commitRes, error: commitErr } = await admin.rpc('commit_room_transition', {
        p_room_id: envelope.roomId,
        p_action_id: envelope.actionId,
        p_actor_user_id: userId,
        p_expected_version: envelope.expectedVersion,
        p_action_type: envelope.type,
        p_new_version: res.state.publicState.version,
        p_phase: res.state.publicState.phase,
        p_fragments: res.state.publicState.fragments,
        p_public_state: res.state.publicState,
        p_private_state: res.state.privateState,
        p_host_user_id: hostMember?.user_id ?? null,
        p_host_state: hostSnap.playerState,
        p_guest_user_id: guestMember?.user_id ?? null,
        p_guest_state: guestSnap.playerState,
      });

      if (commitErr || !commitRes) {
        throw new Error(commitErr?.message || 'Atomic state transition failed');
      }

      // On optimistic version conflict in DB lock, fetch actual committed DB state so client can retry cleanly
      if (commitRes.status !== 'ok') {
        const { data: latestPub } = await admin
          .from('public_state')
          .select('state')
          .eq('room_id', envelope.roomId)
          .single();
        const { data: latestPriv } = await admin
          .from('private_state')
          .select('state')
          .eq('room_id', envelope.roomId)
          .single();
        const latestSnap = sanitizeRoomSnapshot(
          { publicState: latestPub!.state, privateState: latestPriv!.state },
          seat
        );
        return new Response(
          JSON.stringify({
            status: commitRes.status,
            version: commitRes.version,
            errorCode: commitRes.errorCode,
            message:
              commitRes.errorCode === 'STALE_VERSION'
                ? 'State updated concurrently; syncing latest state.'
                : undefined,
            snapshot: latestSnap,
          }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const mySnap = seat === 'host' ? hostSnap : guestSnap;
      return new Response(
        JSON.stringify({
          status: commitRes.status,
          version: commitRes.version,
          errorCode: commitRes.errorCode,
          snapshot: mySnap,
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ errorCode: 'UNKNOWN_OP', message: 'Invalid operation' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ errorCode: 'INTERNAL_ERROR', message: err instanceof Error ? err.message : 'Server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
