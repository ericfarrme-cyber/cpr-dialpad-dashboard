-- Knowledge Hub + Announcements log (Matt, 2026-12-22 "Dashboard Changes").
-- Run once in the Supabase SQL editor. Safe to run twice.
--
--   1. staff_announcements  -- Matt's announcements and policy changes, pasted from
--                              Slack as a paper trail. Read in Coaching & Training.
--   2. knowledge_docs       -- internal policies and procedures: a typed policy, an
--                              uploaded PDF, or both. Searchable by every signed-in
--                              user on the store dashboard; only admins add or edit.
--   3. bucket "knowledge"   -- private; PDFs are handed out as short signed links.
--
-- RLS on, no policies: only the server (service key) reads or writes these.

-- 1. announcements --------------------------------------------------------------------
create table if not exists public.staff_announcements (
  id           bigserial primary key,
  posted_on    date not null,                 -- the day it went out to staff
  title        text,
  body         text not null,                 -- pasted as sent
  channel      text not null default 'Slack',
  audience     text not null default 'all',   -- all | fishers | bloomington | indianapolis | managers
  recorded_by  text,
  recorded_at  timestamptz not null default now()
);
create index if not exists staff_announcements_by_day on public.staff_announcements (posted_on desc, id desc);
alter table public.staff_announcements enable row level security;

-- 2. knowledge hub ----------------------------------------------------------------------
create table if not exists public.knowledge_docs (
  id           bigserial primary key,
  title        text not null,
  category     text not null default 'general', -- general | phones | tablets | computers | consoles | store
  body         text,                            -- a typed policy (simple formatting)
  path         text,                            -- PDF in the "knowledge" bucket
  file_name    text,
  search_text  text,                            -- text read out of the PDF, for search only
  created_by   text,
  created_at   timestamptz not null default now(),
  updated_by   text,
  updated_at   timestamptz not null default now()
);
do $$ begin
  alter table public.knowledge_docs add constraint knowledge_docs_has_content check (body is not null or path is not null);
exception when duplicate_object then null; end $$;
alter table public.knowledge_docs enable row level security;

-- 3. bucket -------------------------------------------------------------------------------
insert into storage.buckets (id, name, public) values ('knowledge', 'knowledge', false) on conflict (id) do nothing;
