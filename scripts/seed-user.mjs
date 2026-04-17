/**
 * One-off: register a staff user via Supabase Auth + link to seed clinic.
 * Run from repo root: node --env-file=.env scripts/seed-user.mjs
 *
 * Requires: VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY in .env
 * (If email confirmation is on, confirm the email in the dashboard before sign-in.)
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

function loadEnv() {
  try {
    const raw = readFileSync(join(root, '.env'), 'utf8');
    for (const line of raw.split('\n')) {
      const m = line.match(/^([^#=]+)=(.*)$/);
      if (!m) continue;
      const k = m[1].trim();
      let v = m[2].trim().replace(/^["']|["']$/g, '');
      if (!process.env[k]) process.env[k] = v;
    }
  } catch {
    /* use process.env only */
  }
}

loadEnv();

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;

const EMAIL = 'yamunaajeeva@gmail.com';
const PASSWORD = 'Hello@123';
const FULL_NAME = 'Yamuna Ajeeva';
const ROLE = 'Administrator';
const SEED_CLINIC_ID = '00000000-0000-0000-0000-000000000001';

if (!url || !key) {
  console.error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY');
  process.exit(1);
}

const supabase = createClient(url, key);

const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
  email: EMAIL,
  password: PASSWORD,
  options: {
    data: { full_name: FULL_NAME, role: ROLE },
  },
});

if (signUpError) {
  if (signUpError.message?.includes('already registered')) {
    const { data: signInData, error: signInError } = await supabase.auth.signInWithPassword({
      email: EMAIL,
      password: PASSWORD,
    });
    if (signInError) {
      console.error('User exists but sign-in failed:', signInError.message);
      process.exit(1);
    }
    const userId = signInData.user?.id;
    if (!userId) {
      console.error('No user id after sign-in');
      process.exit(1);
    }
    const { error: upErr } = await supabase
      .from('user_profiles')
      .update({ clinic_id: SEED_CLINIC_ID, role: ROLE, full_name: FULL_NAME })
      .eq('id', userId);
    if (upErr) console.warn('Profile update:', upErr.message);
    console.log('Existing user signed in; profile linked to seed clinic:', userId);
    process.exit(0);
  }
  console.error('signUp:', signUpError.message);
  process.exit(1);
}

const userId = signUpData.user?.id;
if (!userId) {
  console.error('No user returned. If email confirmation is required, check your inbox or disable it in Supabase Auth settings.');
  process.exit(1);
}

const { error: upErr } = await supabase
  .from('user_profiles')
  .update({ clinic_id: SEED_CLINIC_ID, role: ROLE, full_name: FULL_NAME })
  .eq('id', userId);

if (upErr) {
  console.warn('Could not update user_profiles:', upErr.message);
  console.warn('If the table is missing, run docs/supabase_schema.sql then docs/supabase_setup.sql in the SQL Editor, then run scripts/seed-user-profile.sql');
  console.log('Auth user id (for SQL):', userId);
} else {
  console.log('Created user and linked to MediSync seed clinic.');
  console.log('User id:', userId);
}

console.log('Sign in at the app with email:', EMAIL);
