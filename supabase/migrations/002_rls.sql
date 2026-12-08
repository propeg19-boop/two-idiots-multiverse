-- 002_rls.sql
-- Strict Row-Level Security policies

alter table public.rooms enable row level security;
alter table public.room_players enable row level security;
alter table public.public_state enable row level security;
alter table public.private_state enable row level security;
alter table public.player_state enable row level security;
alter table public.actions enable row level security;

create or replace function public.is_room_member(p_room_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.room_players rp
    where rp.room_id = p_room_id
      and rp.user_id = auth.uid()
  );
$$;

-- rooms: members can read basic room metadata
create policy "rooms_member_select"
on public.rooms
for select
to authenticated
using (public.is_room_member(id));

-- room_players: members can read fellow players (never expose recovery_hash via client select; use public_state)
create policy "room_players_member_select"
on public.room_players
for select
to authenticated
using (public.is_room_member(room_id));

-- public_state: members can read sanitized shared game state
create policy "public_state_member_select"
on public.public_state
for select
to authenticated
using (public.is_room_member(room_id));

-- player_state: strictly owner-only read (UNO private hand)
create policy "player_state_owner_select"
on public.player_state
for select
to authenticated
using (auth.uid() = user_id);

-- actions: members can read sanitized action log
create policy "actions_member_select"
on public.actions
for select
to authenticated
using (public.is_room_member(room_id));

-- private_state: NO client policies at all (service_role only).
-- All mutations go through the game-action Edge Function using service_role + atomic RPC.
