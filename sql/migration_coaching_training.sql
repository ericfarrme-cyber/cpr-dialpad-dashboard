-- Coaching & Training, Company Directory, expense categories (Matt, 2026-12-10
-- "Dashboard Changes"). Run once in the Supabase SQL editor. Safe to run twice.
--
--   1. employee_records.phone       -- the person's own number, for the Company Directory.
--   2. store_expenses.category      -- one of six categories, read off the receipt.
--      store_expenses.kind          -- 'expense' (bought, within budget) or 'request'
--                                      (over budget: asked BEFORE buying, waits for
--                                      the Area Manager or the Advanced Repair Manager).
--   3. employee_training            -- technician level 1-5, board-level start date,
--                                      "board-level repair capable", plan and notes.
--   4. employee_training_signoffs   -- every level change: who signed it off and when.
--   5. employee_notes               -- coaching notes and lateness notes, by hand.
--   6. employee_documents           -- coaching forms and other PDFs (private bucket
--                                      employee-docs, which already exists).
--
-- Every table has RLS on and no policies: only the server (service key) reads or
-- writes them.

-- 1. phone -------------------------------------------------------------------------
alter table public.employee_records add column if not exists phone text;

-- 2. expenses -----------------------------------------------------------------------
alter table public.store_expenses add column if not exists category text;
alter table public.store_expenses add column if not exists kind text not null default 'expense';
do $$ begin
  alter table public.store_expenses add constraint store_expenses_kind_check check (kind in ('expense', 'request'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.store_expenses add constraint store_expenses_category_check check (category is null or category in
    ('cleaning', 'repair_tools', 'repair_equipment', 'soldering', 'office', 'misc'));
exception when duplicate_object then null; end $$;

-- 3. training level -------------------------------------------------------------------
create table if not exists public.employee_training (
  employee                  text primary key,          -- employee_roster.name
  level                     smallint check (level between 1 and 5),
  level_since               date,
  board_training_started_on date,
  board_capable             boolean not null default false,
  plan                      text,                       -- training plan (admin / ARM only)
  notes                     text,                       -- training notes (admin / ARM only)
  updated_by                text,
  updated_at                timestamptz not null default now()
);
alter table public.employee_training enable row level security;

-- 4. sign-offs ----------------------------------------------------------------------------
create table if not exists public.employee_training_signoffs (
  id           bigserial primary key,
  employee     text not null,
  from_level   smallint,
  to_level     smallint not null check (to_level between 1 and 5),
  signed_on    date not null,
  signed_by    text not null,                 -- store lead, ARM or Area Manager
  note         text,
  recorded_by  text,
  recorded_at  timestamptz not null default now()
);
create index if not exists employee_training_signoffs_by_person on public.employee_training_signoffs (employee, signed_on desc);
alter table public.employee_training_signoffs enable row level security;

-- 5. notes -----------------------------------------------------------------------------------
create table if not exists public.employee_notes (
  id           bigserial primary key,
  employee     text not null,
  note_date    date not null,
  kind         text not null default 'note' check (kind in ('note', 'lateness', 'praise')),
  body         text not null,
  recorded_by  text,
  recorded_at  timestamptz not null default now()
);
create index if not exists employee_notes_by_person on public.employee_notes (employee, note_date desc);
alter table public.employee_notes enable row level security;

-- 6. documents ---------------------------------------------------------------------------------
create table if not exists public.employee_documents (
  id           bigserial primary key,
  employee     text not null,
  doc_type     text not null default 'coaching_form' check (doc_type in ('coaching_form', 'training', 'other')),
  title        text not null,
  path         text not null,                 -- employee-docs bucket
  file_name    text,
  mark_id      bigint,                        -- the disciplinary mark it belongs to, if any
  uploaded_by  text,
  uploaded_at  timestamptz not null default now()
);
create index if not exists employee_documents_by_person on public.employee_documents (employee, uploaded_at desc);
alter table public.employee_documents enable row level security;
