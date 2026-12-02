-- Cash & card controls (11-16 meeting: Eric + Matt). Run once in the Supabase
-- SQL editor. Every statement is "if not exists", so running it twice is safe.
--
-- 1. cash_closeouts  -- the closer's nightly check, one row per store per day
-- 2. cash_pickups    -- Matt's every-other-Monday envelope pickup and deposit
-- 3. a private storage bucket for the pasted screenshots
-- 4. row-level security ON for all of it, plus review_credit_decisions
--
-- RLS with no policies = only the server (service key) can read or write.
-- The browser's public key gets nothing. That is deliberate: these are cash
-- figures, and every screen reads them through an authenticated route.

-- ── 1. Nightly close-out ─────────────────────────────────────────────────────
-- At close the closer counts the drawer into RepairQ's VCT (coins included --
-- Eric, 11-16), checks RepairQ's card total against Square's "Items" for that
-- store's reader (device nickname -- Square's LOCATION names are swapped; the
-- 2.8% card surcharge is a service charge, not an item, so Items is the figure
-- that should equal RepairQ), writes the cash on the envelope, and enters it
-- here. A difference over the tolerance ($10, Eric 11-28) flags Matt.
create table if not exists public.cash_closeouts (
  id                      bigserial primary key,
  store                   text not null check (store in ('fishers', 'bloomington', 'indianapolis')),
  business_date           date not null,

  -- who closed (picked from the roster -- store logins are shared) and
  -- which login submitted it
  closed_by               text not null,
  submitted_by_email      text,

  -- CASH: what RepairQ says came in as cash today, and what was counted
  -- for the envelope (the drawer float stays in the drawer, not in either)
  repairq_cash            numeric(10,2),
  cash_counted            numeric(10,2),
  envelope_amount         numeric(10,2),
  written_on_envelope     boolean not null default false,

  -- CARD: RepairQ's credit-card total vs Square "Items" for this store's reader
  repairq_card            numeric(10,2),
  square_items            numeric(10,2),
  square_source           text not null default 'screenshot'
                            check (square_source in ('screenshot', 'typed', 'api')),

  -- differences are computed by the database so no screen can disagree
  cash_variance           numeric(10,2) generated always as (cash_counted - repairq_cash) stored,
  card_variance           numeric(10,2) generated always as (square_items - repairq_card) stored,
  tolerance               numeric(10,2) not null default 10,

  -- the pasted screenshots and what was read off them
  vct_screenshot_path     text,
  square_screenshot_path  text,
  extracted               jsonb,

  note                    text,

  -- ok      = both within tolerance
  -- flagged = something is off; Matt is told on his next login
  -- reviewed = Matt has looked at a flagged night and said what happened
  status                  text not null default 'ok' check (status in ('ok', 'flagged', 'reviewed')),
  reviewed_by             text,
  reviewed_at             timestamptz,
  review_note             text,

  -- set when Matt's pickup collects this night's envelope
  pickup_id               bigint,

  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

-- One close-out per store per day. A corrected entry replaces it (upsert).
create unique index if not exists cash_closeouts_one_per_day
  on public.cash_closeouts (store, business_date);
create index if not exists cash_closeouts_status
  on public.cash_closeouts (status, business_date desc);

-- ── 2. Matt's pickup ─────────────────────────────────────────────────────────
-- Every other Monday: collect the envelopes since the last pickup, count each,
-- check the total against RepairQ's Cash Flow Summary for that store and those
-- dates (filtered to ONE location -- it defaults to all three), deposit at the
-- bank on the way out, record the deposit slip.
create table if not exists public.cash_pickups (
  id                          bigserial primary key,
  store                       text not null check (store in ('fishers', 'bloomington', 'indianapolis')),
  picked_up_on                date not null,
  period_from                 date not null,
  period_to                   date not null,
  picked_up_by                text not null,

  envelopes_expected          numeric(10,2),   -- sum of the close-outs' envelope amounts
  envelopes_counted           numeric(10,2),   -- what Matt counted
  repairq_cash_receipts       numeric(10,2),   -- Cash Flow Summary: cash receipts
  repairq_cash_payouts        numeric(10,2),   -- Cash Flow Summary: cash paid out of the drawer
  bank_deposit_amount         numeric(10,2),
  deposit_slip_ref            text,

  cash_flow_screenshot_path   text,
  deposit_slip_path           text,
  extracted                   jsonb,

  note                        text,
  status                      text not null default 'ok' check (status in ('ok', 'flagged', 'reviewed')),
  created_at                  timestamptz not null default now()
);

create index if not exists cash_pickups_store_date
  on public.cash_pickups (store, picked_up_on desc);

do $$ begin
  alter table public.cash_closeouts
    add constraint cash_closeouts_pickup_fk
    foreign key (pickup_id) references public.cash_pickups(id) on delete set null;
exception when duplicate_object then null;
end $$;

-- ── 3. Screenshot storage (private) ──────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('cash-controls', 'cash-controls', false)
on conflict (id) do nothing;

-- ── 4. Locked to the server ──────────────────────────────────────────────────
alter table public.cash_closeouts enable row level security;
alter table public.cash_pickups   enable row level security;
-- Created 2026-11-20 without this: the public browser key could otherwise
-- write a "confirmed" decision and bypass the Reviews tab's sign-in check.
-- Only server routes read it, so nothing on screen changes.
alter table public.review_credit_decisions enable row level security;
