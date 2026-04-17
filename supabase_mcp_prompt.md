# Supabase Schema Setup via MCP

**User Context**: I am building a Medical Inventory application and I want you (the Perplexity Assistant) to use your MCP integration to connect to my Supabase project and automatically execute the SQL commands required to set up my database tables.

## Prerequisites for Assistant
Before running the SQL, make sure the MCP server for Supabase is configured and connected. If you require connection details, please prompt me for the `SUPABASE_DB_URL`.

---

## 🛠 Required Actions (For the AI Assistant)

Please use your database/SQL tool strictly to execute the following SQL blocks. Execute them sequentially to respect foreign key constraints. 

### 1. Categories Table
Creates a table to organize medical inventory into logical groups (e.g., Pharmaceuticals, Surgical, PPE).

```sql
CREATE TABLE IF NOT EXISTS public.categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS and create standard policies
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read access for all users" ON public.categories FOR SELECT USING (true);
```

### 2. Suppliers Table
Track where the medical items are sourced from.

```sql
CREATE TABLE IF NOT EXISTS public.suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    contact_name TEXT,
    email TEXT,
    phone TEXT,
    address TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read access for all users" ON public.suppliers FOR SELECT USING (true);
```

### 3. Inventory Items Table
The core table containing all medical stock, linking to both categories and suppliers. Includes `expiry_date` which is critical for medical supplies.

```sql
CREATE TABLE IF NOT EXISTS public.inventory_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    sku TEXT UNIQUE,
    category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
    supplier_id UUID REFERENCES public.suppliers(id) ON DELETE SET NULL,
    quantity INTEGER NOT NULL DEFAULT 0,
    unit_price NUMERIC(10, 2) NOT NULL DEFAULT 0.00,
    min_stock_level INTEGER NOT NULL DEFAULT 10,
    expiry_date DATE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.inventory_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read access for all users" ON public.inventory_items FOR SELECT USING (true);
```

### 4. Transactions Table (Stock Movements)
A ledger for auditing stock going IN (receiving), OUT (dispensing), or ADJUSTMENT (audits/expirations).

```sql
-- Create an Enum type for the transaction
CREATE TYPE transaction_type AS ENUM ('IN', 'OUT', 'ADJUSTMENT');

CREATE TABLE IF NOT EXISTS public.transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_id UUID REFERENCES public.inventory_items(id) ON DELETE CASCADE NOT NULL,
    type transaction_type NOT NULL,
    quantity INTEGER NOT NULL, -- positive or negative amount
    reference_note TEXT,
    transaction_date TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    performed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Enable read access for all users" ON public.transactions FOR SELECT USING (true);
```

### 5. (Optional) Initial Seed Data
Insert some initial category types to get the database started.

```sql
INSERT INTO public.categories (name, description) VALUES
('Surgical Supplies', 'Instruments and supplies used in surgery'),
('Medications', 'Pharmaceuticals and drugs'),
('Equipment', 'Durable medical equipment'),
('PPE', 'Personal Protective Equipment')
ON CONFLICT (name) DO NOTHING;
```

---

## 🎯 Completion Criteria
Once you have executed these queries:
1. Fetch the list of created tables (e.g., `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public';`) to confirm exactly what was created.
2. Provide me with a success message and ask if I would like you to generate TypeScript definitions (`supabase gen types`) for these new tables, as I am using Vite + React.
