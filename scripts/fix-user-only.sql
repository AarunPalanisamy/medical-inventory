-- ============================================================
-- Run this in Supabase SQL Editor AFTER fixing the auth user
-- via the dashboard (see instructions below).
-- Project: https://supabase.com/dashboard/project/nqpxrfaprqufnwjnbaez/sql/new
-- ============================================================

-- Step 1: Confirm the user's email (bypasses confirmation requirement)
UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email = 'yamunaajeeva@gmail.com';

-- Step 2: Upsert the Administrator profile
INSERT INTO public.user_profiles (id, full_name, role, clinic_id)
SELECT
    id,
    'Yamuna Ajeeva',
    'Administrator',
    '00000000-0000-0000-0000-000000000001'::uuid
FROM auth.users
WHERE email = 'yamunaajeeva@gmail.com'
ON CONFLICT (id) DO UPDATE SET
    full_name  = 'Yamuna Ajeeva',
    role       = 'Administrator',
    clinic_id  = '00000000-0000-0000-0000-000000000001'::uuid,
    updated_at = NOW();

-- Step 3: Verify — you should see email_confirmed = true and role = Administrator
SELECT
    u.email,
    u.email_confirmed_at IS NOT NULL  AS email_confirmed,
    u.created_at,
    p.full_name,
    p.role,
    c.name                            AS clinic
FROM auth.users u
LEFT JOIN public.user_profiles p ON p.id = u.id
LEFT JOIN public.Clinic c        ON c.clinic_id = p.clinic_id
WHERE u.email = 'yamunaajeeva@gmail.com';
