-- Start date per employee (Matt, 2026-12-07: "Length At Company -- Manually
-- Enter Start Date"). Run once in the Supabase SQL editor. Safe to run twice.
--
-- Typed in by an admin on the Employee Breakdown screen. Nullable: a person
-- with no start date shows "Add start date", never a guessed tenure.
alter table public.employee_roster add column if not exists start_date date;
