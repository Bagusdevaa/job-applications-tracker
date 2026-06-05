-- 0001_initial_schema.sql
-- Initial schema for the job application tracker.
-- Allowed value sets are enforced with CHECK constraints (readable, and a
-- migration is needed to change them either way — same as an enum would be).

-- USERS ---------------------------------------------------------------------
-- One row per account. Mirrors auth.users and holds the ENCRYPTED Gmail
-- refresh token plus the last sync timestamp.
create table public.users (
  id              uuid primary key references auth.users (id) on delete cascade,
  email           text not null,
  name            text,
  google_token    text,            -- encrypted refresh token, never plaintext
  last_synced_at  timestamptz,
  created_at      timestamptz not null default now()
);

-- APPLICATIONS --------------------------------------------------------------
create table public.applications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.users (id) on delete cascade,
  company_name  text not null,
  role_title    text,
  status        text not null default 'applied'
                  check (status in ('applied','screening','interview',
                                    'offer','rejected','ghosted','withdrawn')),
  source        text not null default 'email'
                  check (source in ('email','manual')),
  job_url       text,
  applied_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

-- APPLICATION_EVENTS --------------------------------------------------------
-- Timeline of status changes / notable events for an application.
create table public.application_events (
  id              uuid primary key default gen_random_uuid(),
  application_id  uuid not null references public.applications (id) on delete cascade,
  event_type      text not null default 'status_change'
                    check (event_type in ('status_change','email_received','note')),
  status          text,
  occurred_at     timestamptz not null default now()
);

-- EMAILS --------------------------------------------------------------------
-- Every relevant email pulled from Gmail. gmail_message_id is UNIQUE, so a
-- repeated sync never creates duplicate applications. application_id is
-- nullable: it is filled in once the parser matches the email to a job.
create table public.emails (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.users (id) on delete cascade,
  application_id    uuid references public.applications (id) on delete set null,
  gmail_message_id  text not null unique,
  from_address      text,
  subject           text,
  parsed            boolean not null default false,
  received_at       timestamptz,
  created_at        timestamptz not null default now()
);

-- INDEXES -------------------------------------------------------------------
create index applications_user_id_idx   on public.applications (user_id);
create index applications_status_idx    on public.applications (status);
create index app_events_application_idx on public.application_events (application_id);
create index emails_user_id_idx         on public.emails (user_id);
create index emails_application_id_idx   on public.emails (application_id);
-- Fast lookup of emails still waiting to be parsed.
create index emails_unparsed_idx        on public.emails (user_id) where parsed = false;

-- updated_at trigger for applications ---------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- ROW LEVEL SECURITY --------------------------------------------------------
-- Each user can only touch their own rows. The server-side sync/parser uses
-- the service-role key, which bypasses RLS automatically.
-- Note: inserting the initial public.users row on signup is best handled
-- server-side (service role) or via an on-auth.users trigger, so no insert
-- policy is defined for users here.
alter table public.users              enable row level security;
alter table public.applications       enable row level security;
alter table public.application_events enable row level security;
alter table public.emails             enable row level security;

create policy "users select own" on public.users
  for select using (id = auth.uid());
create policy "users update own" on public.users
  for update using (id = auth.uid());

create policy "applications all own" on public.applications
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "events all own" on public.application_events
  for all
  using (application_id in (select id from public.applications where user_id = auth.uid()))
  with check (application_id in (select id from public.applications where user_id = auth.uid()));

create policy "emails all own" on public.emails
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());
