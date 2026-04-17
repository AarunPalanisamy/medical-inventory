/**
 * One-time bootstrap for Medical Inventory + Supabase:
 * 1) Confirms email for the admin user (fixes "Invalid login credentials" when email is unconfirmed)
 * 2) Upserts public.user_profiles as Administrator linked to the seed clinic
 *
 * Requires in .env:
 *   VITE_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY   ← Settings → API → service_role (secret; never commit)
 *
 * Run: npm run bootstrap:admin
 *
 * If you see "relation user_profiles does not exist", run in SQL Editor first (in order):
 *   docs/supabase_schema.sql
 *   docs/supabase_setup.sql
 */
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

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
    /* ignore */
  }
}

loadEnv();

const url = process.env.VITE_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anonKey = process.env.VITE_SUPABASE_ANON_KEY;

const EMAIL = process.env.BOOTSTRAP_EMAIL || 'yamunaajeeva@gmail.com';
const PASSWORD = process.env.BOOTSTRAP_PASSWORD || 'Hello@123';
const FULL_NAME = process.env.BOOTSTRAP_FULL_NAME || 'Yamuna Ajeeva';
const SEED_CLINIC_ID = '00000000-0000-0000-0000-000000000001';

if (!url || !serviceKey) {
  console.error(`
Missing VITE_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.

1. Open Supabase → Project (nqpxrfaprqufnwjnbaez) → Settings → API
2. Copy "service_role" key (secret) into .env as:
   SUPABASE_SERVICE_ROLE_KEY=eyJ...
3. Run: npm run bootstrap:admin
`);
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function findUserByEmail(email) {
  const perPage = 200;
  let page = 1;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const u = data.users.find((x) => x.email?.toLowerCase() === email.toLowerCase());
    if (u) return u;
    if (!data.users.length || data.users.length < perPage) return null;
    page += 1;
  }
}

let user = await findUserByEmail(EMAIL);

if (!user) {
  const { data, error } = await admin.auth.admin.createUser({
    email: EMAIL,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { full_name: FULL_NAME, role: 'Administrator' },
  });
  if (error) {
    console.error('createUser failed:', error.message);
    process.exit(1);
  }
  user = data.user;
  console.log('Created Auth user:', user.id);
} else {
  const { data, error } = await admin.auth.admin.updateUserById(user.id, {
    email_confirm: true,
    password: PASSWORD,
    user_metadata: { full_name: FULL_NAME, role: 'Administrator' },
  });
  if (error) {
    console.error('updateUserById failed:', error.message);
    process.exit(1);
  }
  user = data.user;
  console.log('Confirmed / updated Auth user:', user.id);
}

const { error: profErr } = await admin.from('user_profiles').upsert(
  {
    id: user.id,
    full_name: FULL_NAME,
    role: 'Administrator',
    clinic_id: SEED_CLINIC_ID,
  },
  { onConflict: 'id' },
);

if (profErr) {
  console.error('user_profiles upsert failed:', profErr.message);
  console.error('If the table is missing, run docs/supabase_schema.sql then docs/supabase_setup.sql in the SQL Editor.');
  process.exit(1);
}

console.log('user_profiles row OK (Administrator, seed clinic).');

if (anonKey) {
  const anon = createClient(url, anonKey);
  const signIn = await anon.auth.signInWithPassword({ email: EMAIL, password: PASSWORD });
  if (signIn.error) {
    console.warn('Sign-in check failed:', signIn.error.message);
  } else {
    console.log('Verified: sign-in with anon key succeeds. You can use the app now.');
  }
} else {
  console.log('Add VITE_SUPABASE_ANON_KEY to .env to run a live sign-in check.');
}
