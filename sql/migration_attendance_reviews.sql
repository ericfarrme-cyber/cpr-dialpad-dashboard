-- Attendance reviews (Matt, 2026-12-05: "prompt a review for every late
-- clock-in, missed clock-in and no-clock, similar to the cash close-out").
-- Run once in the Supabase SQL editor. Safe to run twice.
--
-- One row per WhenIWork SHIFT that someone has reviewed. The shift itself is
-- never copied here -- it is read live from WhenIWork every time -- except for
-- a snapshot of what it looked like when it was reviewed, so a later timesheet
-- edit cannot silently change what the reviewer was agreeing to.
--
-- RLS on with no policies: only the server (service key) reads or writes.
-- A list of who was late is a personnel record.
create table if not exists public.attendance_reviews (
  id             bigserial primary key,
  shift_id       text not null,               -- WhenIWork shift id
  shift_date     date not null,
  employee       text not null,
  store          text,
  -- what the dashboard said about the shift when it was reviewed
  status_seen    text not null check (status_seen in ('late', 'no_punch', 'entered')),
  minutes_late   integer,
  -- excused = there was a reason (traffic called in, swapped with a manager's OK,
  --           was here and forgot to punch); counts = it stands as late / missed
  outcome        text not null check (outcome in ('excused', 'counts')),
  note           text not null check (length(trim(note)) > 0),
  reviewed_by    text not null,
  reviewed_at    timestamptz not null default now()
);

create unique index if not exists attendance_reviews_one_per_shift
  on public.attendance_reviews (shift_id);
create index if not exists attendance_reviews_date
  on public.attendance_reviews (shift_date desc);

alter table public.attendance_reviews enable row level security;
