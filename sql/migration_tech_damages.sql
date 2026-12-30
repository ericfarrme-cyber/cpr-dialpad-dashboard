-- Tech damages (Matt, 2026-12-30 "Tech Damage Policy"; Eric: "build it, tracking only
-- for January"). Run once in the Supabase SQL editor. Safe to run twice.
--
--   1. tech_damages   -- one row per part damaged out in RepairQ, swept from the
--                        Inventory Usage Detail > Damaged report by the Chrome
--                        extension and saved through the dashboard (the person's own
--                        sign-in). Holds who marked it, the ticket, the raw part cost,
--                        and the inventory manager's decision: which technician it
--                        belongs to and whether it counts. Plus the technician's
--                        dispute and the Area Manager's ruling.
--   2. damage_sweeps  -- one row per sweep of a store and month: RepairQ's own line
--                        count and total, so the screen can say whether the rows add
--                        up to the report.
--
-- Tracking only: nothing here changes pay. RLS on, no policies: only the server
-- (service key) reads or writes these.

create table if not exists public.tech_damages (
  id                 bigserial primary key,
  period             text not null,                 -- YYYY-MM, the report month swept
  store              text not null check (store in ('fishers', 'bloomington', 'indianapolis')),
  unit_id            text unique,                   -- RepairQ inventory item id; null when not traced
  line_key           text unique,                   -- period|store|catalog item|n for a line that could not be traced
  catalog_item       text not null,
  item_type          text,
  cost               numeric(10,2) not null default 0,  -- raw part cost from RepairQ; shipping never included
  ticket_number      text,
  damaged_by         text,                          -- as RepairQ writes it, e.g. "Hitti, Duncan"
  damaged_by_name    text,                          -- resolved through the roster
  ticket_repaired_by text,                          -- from ticket_grades, when the ticket was graded
  damaged_on         date,
  damaged_time       text,
  note               text,                          -- the note typed when the part was marked Damaged
  source             text not null default 'sweep' check (source in ('sweep', 'manual')),
  traced             boolean not null default false,
  gone_from_report   boolean not null default false, -- a later sweep no longer finds it
  technician         text,                          -- who the inventory manager says caused it
  decision           text check (decision in ('counts', 'excluded')),
  exclude_reason     text,
  decided_by         text,                          -- 'auto' for the automatic sorting
  decided_at         timestamptz,
  decision_note      text,
  shared_at          timestamptz,                   -- totals shared with the technician; starts the 3-day dispute window
  dispute_text       text,
  disputed_at        timestamptz,
  disputed_by        text,
  dispute_status     text check (dispute_status in ('open', 'upheld', 'rejected')),
  dispute_ruled_by   text,
  dispute_ruled_at   timestamptz,
  dispute_ruling     text,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);
create index if not exists tech_damages_by_month on public.tech_damages (period, store);
create index if not exists tech_damages_by_tech on public.tech_damages (technician, period);
alter table public.tech_damages enable row level security;

create table if not exists public.damage_sweeps (
  id            bigserial primary key,
  period        text not null,
  store         text not null,
  report_lines  int not null,
  report_qty    int not null,
  report_total  numeric(10,2) not null,
  traced        int not null default 0,
  untraced      int not null default 0,
  swept_by      text,
  swept_at      timestamptz not null default now(),
  details       jsonb
);
create index if not exists damage_sweeps_by_month on public.damage_sweeps (period, store, swept_at desc);
alter table public.damage_sweeps enable row level security;
