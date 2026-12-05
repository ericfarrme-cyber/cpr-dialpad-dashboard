-- Per-person payroll lines (Eric + Matt, 2026-12-05). Run once in the Supabase
-- SQL editor. Safe to run twice.
--
-- The Profitability tab's "Import Payroll PDF" has always read each person's
-- hours and Total Expense (pay + employer liability -- the true cost), split
-- it across stores by their WhenIWork schedule, saved the three store totals
-- to the P&L, and thrown the per-person lines away. Keeping them is what lets
-- the Labor tab show cost per store per DAY, and cost per hour per person,
-- from the real payroll rather than an estimated wage + burden.
--
-- One row per person per P&L month. Applying payroll to a month replaces that
-- month's rows, exactly as it replaces the month's payroll figure, so the two
-- cannot drift apart.
--
-- RLS on with no policies: only the server (service key) reads or writes.
-- These are individual pay figures; this repo is public, so they live here
-- and nowhere else.
create table if not exists public.payroll_lines (
  id                bigserial primary key,
  pnl_period        text not null check (pnl_period ~ '^\d{4}-\d{2}$'),  -- P&L month it was applied to
  pay_period_start  date not null,
  pay_period_end    date not null,
  employee          text not null,          -- "First Last" as normalised by the import
  raw_name          text,                   -- as printed on the payroll ("Last, First M")
  hours             numeric(8,2) not null default 0,
  total_expense     numeric(10,2) not null, -- Total Paid + Employer Liability
  -- how the import placed this person's cost:
  --   schedule     = by their WhenIWork hours at each store in the pay period
  --   area_manager = 1/5 per store + 2/5 corporate
  --   roster       = no schedule found; all of it at their roster store
  --   unassigned   = neither; not in any store total
  method            text not null check (method in ('schedule', 'area_manager', 'roster', 'unassigned')),
  shift_name        text,                   -- employee_shifts.employee_name it matched (lowercase)
  roster_store      text,
  split             jsonb,                  -- {fishers, bloomington, indianapolis, corporate} as applied
  entries           integer,                -- check dates combined into this line
  imported_by       text,
  imported_at       timestamptz not null default now()
);

create unique index if not exists payroll_lines_one_per_person_month
  on public.payroll_lines (pnl_period, employee);
create index if not exists payroll_lines_period
  on public.payroll_lines (pay_period_start, pay_period_end);

alter table public.payroll_lines enable row level security;
