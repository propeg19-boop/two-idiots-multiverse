-- 004_storage.sql
-- Private storage buckets for Doodleverse sketches & Finale personal media

insert into storage.buckets (id, name, public)
values ('doodle-evidence', 'doodle-evidence', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('finale-media', 'finale-media', false)
on conflict (id) do nothing;

-- All uploads/signed URLs are mediated by the Edge Function using service_role
-- after verifying round reveal gates and finale unlock gates.
