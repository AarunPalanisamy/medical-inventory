-- Run in Supabase → SQL Editor for project https://nqpxrfaprqufnwjnbaez.supabase.co
-- AFTER you have applied docs/supabase_schema.sql and docs/supabase_setup.sql
--
-- Links the Auth user yamunaajeeva@gmail.com to the seed clinic as Administrator.

INSERT INTO public.user_profiles (id, full_name, role, clinic_id)
SELECT
  u.id,
  'Yamuna Ajeeva',
  'Administrator',
  '00000000-0000-0000-0000-000000000001'::uuid
FROM auth.users u
WHERE u.email = 'yamunaajeeva@gmail.com'
ON CONFLICT (id) DO UPDATE SET
  full_name = EXCLUDED.full_name,
  role = EXCLUDED.role,
  clinic_id = EXCLUDED.clinic_id;
