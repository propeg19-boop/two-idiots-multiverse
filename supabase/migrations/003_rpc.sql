-- 003_rpc.sql
-- Atomic Compare-And-Swap state commit RPC (called exclusively by service_role Edge Function)

create or replace function public.commit_room_transition(
  p_room_id uuid,
  p_action_id uuid,
  p_actor_user_id uuid,
  p_expected_version bigint,
  p_action_type text,
  p_new_version bigint,
  p_phase text,
  p_fragments integer,
  p_public_state jsonb,
  p_private_state jsonb,
  p_host_user_id uuid,
  p_host_state jsonb,
  p_guest_user_id uuid,
  p_guest_state jsonb
)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_existing_outcome jsonb;
  v_current_version bigint;
begin
  -- Lock room row first
  select version into v_current_version
  from public.rooms
  where id = p_room_id
  for update;

  if not found then
    return jsonb_build_object('status', 'error', 'errorCode', 'ROOM_NOT_FOUND', 'version', 0);
  end if;

  -- Check idempotent action BEFORE version conflict
  select outcome into v_existing_outcome
  from public.actions
  where room_id = p_room_id and action_id = p_action_id;

  if found then
    return jsonb_build_object('status', 'duplicate', 'version', v_current_version);
  end if;

  -- Enforce optimistic version check
  if v_current_version <> p_expected_version then
    return jsonb_build_object('status', 'error', 'errorCode', 'STALE_VERSION', 'version', v_current_version);
  end if;

  update public.rooms
  set version = p_new_version,
      phase = p_phase,
      fragments = p_fragments
  where id = p_room_id;

  update public.public_state
  set version = p_new_version,
      state = p_public_state,
      updated_at = now()
  where room_id = p_room_id;

  update public.private_state
  set version = p_new_version,
      state = p_private_state,
      updated_at = now()
  where room_id = p_room_id;

  if p_host_user_id is not null then
    insert into public.player_state (room_id, user_id, seat, version, state, updated_at)
    values (p_room_id, p_host_user_id, 'host', p_new_version, p_host_state, now())
    on conflict (room_id, user_id)
    do update set version = excluded.version, state = excluded.state, updated_at = now();
  end if;

  if p_guest_user_id is not null then
    insert into public.player_state (room_id, user_id, seat, version, state, updated_at)
    values (p_room_id, p_guest_user_id, 'guest', p_new_version, p_guest_state, now())
    on conflict (room_id, user_id)
    do update set version = excluded.version, state = excluded.state, updated_at = now();
  end if;

  insert into public.actions (room_id, action_id, actor_user_id, expected_version, action_type, outcome)
  values (
    p_room_id,
    p_action_id,
    p_actor_user_id,
    p_expected_version,
    p_action_type,
    jsonb_build_object('status', 'ok', 'version', p_new_version)
  );

  return jsonb_build_object('status', 'ok', 'version', p_new_version);
end;
$$;

revoke all on function public.commit_room_transition from public, anon, authenticated;
