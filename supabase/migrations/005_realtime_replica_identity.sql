-- 005_realtime_replica_identity.sql
-- Ensure Realtime postgres_changes filters (room_id=eq.<id>) emit full change payloads cleanly

alter table public.public_state replica identity full;
alter table public.player_state replica identity full;
