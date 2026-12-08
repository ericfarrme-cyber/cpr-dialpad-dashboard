-- Employee records + disciplinary marks (Matt, 2026-12-08: "position, gross wage ... start
-- date, and date promoted from original position; add a WIP section that is progressive
-- discipline/disciplinary marks"). Run once in the Supabase SQL editor. Safe to run twice.
-- Replaces sql/migration_roster_start_date.sql, which was never run.
--
-- WHY NOT COLUMNS ON employee_roster: the roster's list route returns every column to
-- anyone (the booking pickers read it), so a wage there would be public. These tables have
-- RLS on and NO policies: only the server (service key) reads or writes them, and the only
-- route that does is /api/dialpad/employee-breakdown, which is admin-only.
--
-- Pay is stored here and nowhere else -- never in code, docs or the repo (it is public).

create table if not exists public.employee_records (
  employee          text primary key,          -- employee_roster.name
  position          text,                      -- current position / title
  original_position text,                      -- what they were hired as
  promoted_on       date,                      -- when they moved off the original position
  start_date        date,
  pay_type          text check (pay_type in ('hourly', 'salary')),
  pay_rate          numeric(10,2) check (pay_rate is null or pay_rate >= 0),  -- gross: $/hour or $/year
  notes             text,
  updated_by        text,
  updated_at        timestamptz not null default now()
);
alter table public.employee_records enable row level security;

-- Progressive discipline. A mark is a record of something that happened, so it is
-- never edited in place: correct one by removing it (admin) and recording it again.
create table if not exists public.employee_discipline (
  id           bigserial primary key,
  employee     text not null,                  -- employee_roster.name
  mark_date    date not null,
  level        text not null check (level in ('coaching', 'verbal', 'written', 'final')),
  reason       text not null,
  note         text,
  recorded_by  text,
  recorded_at  timestamptz not null default now()
);
create index if not exists employee_discipline_by_person on public.employee_discipline (employee, mark_date desc);
alter table public.employee_discipline enable row level security;
