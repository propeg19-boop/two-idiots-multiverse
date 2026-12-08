-- 001_schema.sql
-- Two Idiots Across the Multiverse — Authoritative Multiplayer Schema

create extension if not exists pgcrypto;

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code_hash text unique not null,
  case_number text not null,
  phase text not null default 'lobby',
  version bigint not null default 1,
  current_game text,
  fragments integer not null default 0,
  is_locked boolean not null default false,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '7 days')
);

create table if not exists public.room_players (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null,
  seat text not null check (seat in ('host', 'guest')),
  role text not null check (role in ('leo', 'birthday')),
  display_name text not null,
  avatar_id text not null default 'detective-leo',
  ready boolean not null default false,
  recovery_hash text not null,
  last_seen_at timestamptz not null default now(),
  primary key (room_id, seat),
  unique (room_id, user_id)
);

create table if not exists public.public_state (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  version bigint not null default 1,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- Backend-only table: zero client RLS policies
create table if not exists public.private_state (
  room_id uuid primary key references public.rooms(id) on delete cascade,
  version bigint not null default 1,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.player_state (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null,
  seat text not null check (seat in ('host', 'guest')),
  version bigint not null default 1,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create table if not exists public.actions (
  room_id uuid not null references public.rooms(id) on delete cascade,
  action_id uuid not null,
  actor_user_id uuid not null,
  expected_version bigint not null,
  action_type text not null,
  outcome jsonb not null,
  created_at timestamptz not null default now(),
  primary key (room_id, action_id)
);

create index if not exists idx_room_players_user on public.room_players(user_id);
create index if not exists idx_rooms_expires on public.rooms(expires_at);

-- Enable Realtime on public_state and player_state
alter publication supabase_realtime add table public.public_state;
alter publication supabase_realtime add table public.player_state;
