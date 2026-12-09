-- Store operations (Matt, 2026-12-09 "Additional Dashboard Changes"). Run once in the
-- Supabase SQL editor. Safe to run twice.
--
--   1. Duties on the employee record (Advanced Repair Manager, Inventory Manager)
--      and the expanded record: last raise, health care, PTO, work email, home store,
--      emergency contact, offer letter + the responsibilities read from it.
--   2. store_info       -- each store's phone and email, for the Store Breakdown.
--   3. inventory_reports -- the inventory manager's bi-weekly damage/shrinkage upload.
--   4. store_expenses    -- supplies/tools bought by a store, against its budget.
--   5. Two PRIVATE buckets: store-ops (receipts, report screenshots) and
--      employee-docs (offer letters). Files are handed out as short-lived signed links.
--
-- Every table has RLS on and no policies: only the server (service key) reads or
-- writes them. Pay and personal details live here and nowhere else -- this repo is
-- public.

-- 1. employee record ----------------------------------------------------------
alter table public.employee_records add column if not exists duties text[] not null default '{}';
alter table public.employee_records add column if not exists last_raise_on date;
alter table public.employee_records add column if not exists last_raise_amount numeric(10,2);
alter table public.employee_records add column if not exists health_care text;
alter table public.employee_records add column if not exists pto text;
alter table public.employee_records add column if not exists work_email text;
alter table public.employee_records add column if not exists home_store text;
alter table public.employee_records add column if not exists emergency_name text;
alter table public.employee_records add column if not exists emergency_phone text;
alter table public.employee_records add column if not exists emergency_relation text;
alter table public.employee_records add column if not exists offer_letter_path text;
alter table public.employee_records add column if not exists offer_letter_name text;
alter table public.employee_records add column if not exists offer_letter_at timestamptz;
alter table public.employee_records add column if not exists responsibilities jsonb;
alter table public.employee_records add column if not exists responsibilities_at timestamptz;

-- 2. store details --------------------------------------------------------------
create table if not exists public.store_info (
  store       text primary key check (store in ('fishers', 'bloomington', 'indianapolis')),
  phone       text,
  email       text,
  updated_by  text,
  updated_at  timestamptz not null default now()
);
alter table public.store_info enable row level security;

-- 3. inventory reports (damage / shrinkage, due every two weeks) ------------------
create table if not exists public.inventory_reports (
  id              bigserial primary key,
  store           text not null check (store in ('fishers', 'bloomington', 'indianapolis')),
  period_shown    text,                       -- the date range printed on the report
  damaged         numeric(10,2) not null default 0,
  shrinkage       numeric(10,2) not null default 0,
  voided          numeric(10,2) not null default 0,
  unclassified    numeric(10,2) not null default 0,
  lines           jsonb,                      -- every line the reader found
  screenshot_path text,
  uploaded_by     text,
  uploaded_email  text,
  created_at      timestamptz not null default now()
);
create index if not exists inventory_reports_by_store on public.inventory_reports (store, created_at desc);
alter table public.inventory_reports enable row level security;

-- 4. store expenses ---------------------------------------------------------------
create table if not exists public.store_expenses (
  id              bigserial primary key,
  store           text not null check (store in ('fishers', 'bloomington', 'indianapolis')),
  spent_on        date not null,
  vendor          text,
  what            text not null,
  amount          numeric(10,2) not null check (amount > 0),
  receipt_path    text,
  entered_by      text,
  entered_email   text,
  created_at      timestamptz not null default now(),
  -- Over the month's budget: needs the Area Manager or Advanced Repair Manager.
  needs_approval  boolean not null default false,
  decision        text check (decision in ('approved', 'declined')),
  decided_by      text,
  decided_at      timestamptz,
  decision_note   text
);
create index if not exists store_expenses_by_store on public.store_expenses (store, spent_on desc);
alter table public.store_expenses enable row level security;

-- 5. private buckets ----------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('store-ops', 'store-ops', false) on conflict (id) do nothing;
insert into storage.buckets (id, name, public) values ('employee-docs', 'employee-docs', false) on conflict (id) do nothing;
