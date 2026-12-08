# Database Schema & Access Model

## Tables

1. `rooms`
   - `id uuid primary key`
   - `code_hash text unique not null` (SHA-256 of normalized 8-char Case Number)
   - `phase text not null`
   - `version bigint not null default 1`
   - `current_game text`
   - `fragments integer not null default 0`
   - `is_locked boolean not null default false` (set true once 2 players join)
   - `created_at timestamptz not null default now()`
   - `expires_at timestamptz not null default (now() + interval '7 days')`

2. `room_players`
   - `room_id uuid references rooms(id) on delete cascade`
   - `user_id uuid not null`
   - `seat text check (seat in ('host', 'guest')) not null`
   - `role text check (role in ('leo', 'birthday')) not null`
   - `display_name text not null`
   - `avatar_id text not null`
   - `ready boolean not null default false`
   - `recovery_hash text not null` (SHA-256 of private per-seat recovery token)
   - `last_seen_at timestamptz not null default now()`
   - Primary key `(room_id, seat)`, unique `(room_id, user_id)`

3. `public_state`
   - `room_id uuid primary key references rooms(id) on delete cascade`
   - `version bigint not null`
   - `state jsonb not null` (Sanitized public view: players, phase, current game, scores, doodle reveals, basketball shot replays, UNO counts/top discard/active color/penalty/last surprise event, finale unlock status)
   - `updated_at timestamptz not null default now()`

4. `private_state` (Backend / Service Role ONLY — zero client RLS policies)
   - `room_id uuid primary key references rooms(id) on delete cascade`
   - `version bigint not null`
   - `state jsonb not null` (Full 168-card deck & RNG seed, both hands, pending surprise state & flags, doodle prompt pool state, finale secret hash)
   - `updated_at timestamptz not null default now()`

5. `player_state` (Owner-read-only via RLS `auth.uid() = user_id`)
   - `room_id uuid references rooms(id) on delete cascade`
   - `user_id uuid not null`
   - `version bigint not null`
   - `state jsonb not null` (Own UNO hand, private prompts/status)
   - Primary key `(room_id, user_id)`

6. `actions`
   - `room_id uuid references rooms(id) on delete cascade`
   - `action_id uuid not null`
   - `actor_user_id uuid not null`
   - `expected_version bigint not null`
   - `action_type text not null`
   - `outcome jsonb not null` (Sanitized status/version, never private cards)
   - `created_at timestamptz not null default now()`
   - Primary key `(room_id, action_id)`

## Storage Buckets
- `doodle-evidence` (Private bucket): Stores submitted PNG drawings `{room_id}/{round}/{seat}.png`. Revealed via backend-generated signed URLs only after both submit or round deadline expires.
- `finale-media` (Private bucket): Optional personal song & photos, served via signed URLs after Universe 99 letter gate unlocks.
