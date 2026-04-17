# MediSync — Setup Guide

## Prerequisites
- Node.js 18+
- A [Supabase](https://supabase.com) account (free tier works)

---

## 1. Create Supabase Project
1. Go to https://supabase.com → New project
2. Note your **Project URL** and **anon/public key** from Settings → API

---

## 2. Configure Environment
```bash
cp .env.example .env
```
Edit `.env` and fill in:
```
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
```

---

## 3. Run Database Migrations
In Supabase dashboard → **SQL Editor**, run these files **in order**:

1. `docs/supabase_schema.sql` — Core schema (tables, indexes)
2. `docs/supabase_setup.sql` — Extensions (user_profiles, RLS, seed data)

---

## 4. Create First Admin User
In Supabase → **Authentication → Users** → Add User:
- Email: `admin@yourclinic.com`
- Password: (set a strong password)
- **User Metadata** (important):
  ```json
  { "full_name": "Admin Name", "role": "Administrator" }
  ```

After creating the user, go to SQL Editor and link them to the clinic:
```sql
UPDATE public.user_profiles
SET clinic_id = '00000000-0000-0000-0000-000000000001',
    role = 'Administrator'
WHERE id = '<paste-user-id-here>';
```

---

## 5. Create Staff Accounts
For each staff member, repeat step 4 with appropriate roles:
- `Receptionist` — Patient check-in, queue management
- `Doctor` — Consultations, prescriptions
- `Pharmacist` — Dispensing, inventory
- `Lab Technician` — Lab orders, results
- `Administrator` — Full access + settings

---

## 6. Run the App
```bash
npm install
npm run dev
```

Open http://localhost:5173 and sign in.

---

## Role Permissions Matrix

| Feature          | Receptionist | Doctor | Pharmacist | Lab Tech | Admin |
|------------------|:---:|:---:|:---:|:---:|:---:|
| Dashboard        | ✅  | ✅  | ✅  | ✅  | ✅  |
| Patient Register | ✅  | ✅  | ❌  | ❌  | ✅  |
| Queue Management | ✅  | ✅  | ❌  | ✅  | ✅  |
| Consultations    | ❌  | ✅  | ❌  | ❌  | ✅  |
| Pharmacy         | ❌  | ❌  | ✅  | ❌  | ✅  |
| Lab Orders       | ✅  | ✅  | ❌  | ✅  | ✅  |
| Settings         | ❌  | ❌  | ❌  | ❌  | ✅  |

---

## Architecture
```
Frontend: React 19 + TypeScript + Vite
Backend:  Supabase (PostgreSQL + Auth + Realtime)
Routing:  React Router 7
Icons:    Lucide React
```

## Key Features Built
- ✅ Authentication (email/password via Supabase Auth)
- ✅ Role-based access control (5 roles)
- ✅ Patient registration & search
- ✅ Queue management (real-time via Supabase Realtime)
- ✅ Clinical consultation workflow
- ✅ E-Prescription with allergy alerts & dosage guidelines
- ✅ Pharmacy — prescription dispensing
- ✅ Pharmacy — inventory management (FEFO tracking)
- ✅ Lab orders — full workflow (order → collect → result → verify)
- ✅ Settings — clinic info, drug catalog, test catalog, user management
- ✅ Enterprise UI with professional design system
