-- Run in Supabase → SQL Editor (same project as your app).
-- Use this when sign-in fails with "Invalid login credentials" but the user exists:
-- email confirmation is required and they have not clicked the magic link yet.
--
-- Confirms the email for yamunaajeeva@gmail.com so password sign-in works immediately.

UPDATE auth.users
SET email_confirmed_at = COALESCE(email_confirmed_at, NOW())
WHERE email = 'yamunaajeeva@gmail.com';
