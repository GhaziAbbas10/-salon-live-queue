-- Salon Live Queue: initial schema.
-- Public (anon) may only SELECT salons, chairs and tickets. Every write goes
-- through the Next.js server using the service-role key.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.salons (
  id                    uuid primary key default gen_random_uuid(),
  slug                  text not null unique
                        check (slug ~ '^[a-z0-9](?:[a-z0-9-]{0,38}[a-z0-9])?$'),
  name                  text not null check (char_length(name) between 1 and 80),
  address               text,
  timezone              text not null default 'Asia/Karachi',
  token_prefix          text not null default 'A' check (token_prefix ~ '^[A-Z]{1,3}$'),
  avg_service_minutes   int  not null default 30 check (avg_service_minutes between 1 and 480),
  notify_when_ahead     int  not null default 2  check (notify_when_ahead between 0 and 50),
  no_show_grace_minutes int  not null default 10 check (no_show_grace_minutes between 0 and 120),
  is_queue_open         boolean not null default true,
  max_queue             int check (max_queue is null or max_queue > 0),
  default_language      text not null default 'en' check (default_language in ('en', 'ur')),
  theme                 jsonb not null default '{"preset": "neon-night"}'::jsonb,
  logo_url              text,
  wa_template_soon      text,
  wa_template_turn      text,
  is_demo               boolean not null default false,
  created_at            timestamptz not null default now()
);

create table public.salon_secrets (
  salon_id       uuid primary key references public.salons (id) on delete cascade,
  staff_pin_hash text not null
);

create table public.chairs (
  id         uuid primary key default gen_random_uuid(),
  salon_id   uuid not null references public.salons (id) on delete cascade,
  label      text not null check (char_length(label) between 1 and 40),
  sort_order int  not null default 0,
  is_active  boolean not null default true
);
create index chairs_salon_idx on public.chairs (salon_id, sort_order);

create table public.tickets (
  id            uuid primary key default gen_random_uuid(),
  salon_id      uuid not null references public.salons (id) on delete cascade,
  service_date  date not null,
  token_number  int  not null,
  token_label   text not null,
  status        text not null default 'waiting'
                check (status in ('waiting', 'called', 'in_service', 'done', 'no_show', 'cancelled')),
  chair_id      uuid references public.chairs (id) on delete set null,
  source        text not null check (source in ('online', 'walk_in')),
  joined_at     timestamptz not null default now(),
  called_at     timestamptz,
  started_at    timestamptz,
  finished_at   timestamptz,
  soon_alert_at timestamptz,
  turn_alert_at timestamptz,
  unique (salon_id, service_date, token_number)
);
create index tickets_salon_day_idx on public.tickets (salon_id, service_date, status, token_number);
-- A chair can hold at most one active ticket per day.
create unique index tickets_one_active_per_chair
  on public.tickets (chair_id, service_date)
  where status in ('called', 'in_service');

create table public.ticket_contacts (
  ticket_id       uuid primary key references public.tickets (id) on delete cascade,
  customer_name   text not null,
  phone_e164      text,
  access_key_hash text not null
);
create index ticket_contacts_phone_idx on public.ticket_contacts (phone_e164) where phone_e164 is not null;

create table public.daily_counters (
  salon_id     uuid not null references public.salons (id) on delete cascade,
  service_date date not null,
  last_number  int  not null,
  primary key (salon_id, service_date)
);

create table public.rate_limits (
  bucket   text primary key,
  count    int not null,
  reset_at timestamptz not null
);

-- Today's tickets, where "today" is the salon's local date. security_invoker
-- makes the view obey the RLS policies of the underlying tables.
create view public.tickets_today with (security_invoker = true) as
  select t.*
  from public.tickets t
  join public.salons s on s.id = t.salon_id
  where t.service_date = (now() at time zone s.timezone)::date;

-- ---------------------------------------------------------------------------
-- Row level security & privileges
-- ---------------------------------------------------------------------------

alter table public.salons          enable row level security;
alter table public.salon_secrets   enable row level security;
alter table public.chairs          enable row level security;
alter table public.tickets         enable row level security;
alter table public.ticket_contacts enable row level security;
alter table public.daily_counters  enable row level security;
alter table public.rate_limits     enable row level security;

revoke all on public.salons, public.salon_secrets, public.chairs, public.tickets,
              public.ticket_contacts, public.daily_counters, public.rate_limits,
              public.tickets_today
  from anon, authenticated;

grant select on public.salons, public.chairs, public.tickets, public.tickets_today
  to anon, authenticated;

create policy "public read salons"  on public.salons  for select to anon, authenticated using (true);
create policy "public read chairs"  on public.chairs  for select to anon, authenticated using (true);
create policy "public read tickets" on public.tickets for select to anon, authenticated using (true);
-- salon_secrets, ticket_contacts, daily_counters and rate_limits have no
-- policies: only the service role (which bypasses RLS) can touch them.

-- ---------------------------------------------------------------------------
-- Functions (service role only)
-- ---------------------------------------------------------------------------

-- Join the queue. Returns the caller's existing active ticket when the phone
-- already has a waiting/called ticket today. Raises QUEUE_CLOSED / QUEUE_FULL.
create or replace function public.join_queue(
  p_salon_id        uuid,
  p_name            text,
  p_phone           text,
  p_source          text,
  p_access_key_hash text,
  p_enforce_limits  boolean default true
) returns table (ticket_id uuid, token_label text, is_existing boolean)
language plpgsql
set search_path = public
as $$
#variable_conflict use_column
declare
  v_salon     public.salons%rowtype;
  v_today     date;
  v_existing  record;
  v_waiting   int;
  v_number    int;
  v_ticket_id uuid;
  v_label     text;
begin
  select * into v_salon from public.salons where id = p_salon_id;
  if not found then
    raise exception 'SALON_NOT_FOUND';
  end if;
  v_today := (now() at time zone v_salon.timezone)::date;

  if p_phone is not null then
    -- Serialise joins for the same phone so duplicates can't slip through.
    perform pg_advisory_xact_lock(hashtextextended(p_salon_id::text || ':' || p_phone, 0));
    select t.id, t.token_label into v_existing
      from public.tickets t
      join public.ticket_contacts c on c.ticket_id = t.id
     where t.salon_id = p_salon_id
       and t.service_date = v_today
       and t.status in ('waiting', 'called')
       and c.phone_e164 = p_phone
     order by t.token_number
     limit 1;
    if found then
      return query select v_existing.id, v_existing.token_label, true;
      return;
    end if;
  end if;

  if p_enforce_limits then
    if not v_salon.is_queue_open then
      raise exception 'QUEUE_CLOSED';
    end if;
    if v_salon.max_queue is not null then
      select count(*) into v_waiting
        from public.tickets t
       where t.salon_id = p_salon_id and t.service_date = v_today and t.status = 'waiting';
      if v_waiting >= v_salon.max_queue then
        raise exception 'QUEUE_FULL';
      end if;
    end if;
  end if;

  insert into public.daily_counters as dc (salon_id, service_date, last_number)
  values (p_salon_id, v_today, 1)
  on conflict (salon_id, service_date) do update set last_number = dc.last_number + 1
  returning dc.last_number into v_number;

  v_label := v_salon.token_prefix || '-' || v_number;

  insert into public.tickets (salon_id, service_date, token_number, token_label, status, source)
  values (p_salon_id, v_today, v_number, v_label, 'waiting', p_source)
  returning id into v_ticket_id;

  insert into public.ticket_contacts (ticket_id, customer_name, phone_e164, access_key_hash)
  values (v_ticket_id, p_name, p_phone, p_access_key_hash);

  return query select v_ticket_id, v_label, false;
end;
$$;

-- Finish the chair's current ticket (done or no_show) and call the next
-- waiting ticket, in one transaction. p_expected_ticket_id is the ticket the
-- caller saw on the chair (null for "Call next" on an empty chair); if the
-- chair has moved on since, nothing changes, so double taps are harmless.
-- Returns the ticket now called to this chair, or null.
create or replace function public.advance_chair(
  p_chair_id           uuid,
  p_expected_ticket_id uuid,
  p_outcome            text default 'done'
) returns uuid
language plpgsql
set search_path = public
as $$
#variable_conflict use_column
declare
  v_chair   public.chairs%rowtype;
  v_today   date;
  v_current public.tickets%rowtype;
  v_next    uuid;
begin
  if p_outcome not in ('done', 'no_show') then
    raise exception 'BAD_OUTCOME';
  end if;

  select * into v_chair from public.chairs where id = p_chair_id for update;
  if not found then
    raise exception 'CHAIR_NOT_FOUND';
  end if;
  select (now() at time zone s.timezone)::date into v_today
    from public.salons s where s.id = v_chair.salon_id;

  select * into v_current
    from public.tickets t
   where t.chair_id = p_chair_id
     and t.service_date = v_today
     and t.status in ('called', 'in_service')
   for update;

  if found then
    if p_expected_ticket_id is distinct from v_current.id then
      return v_current.id;
    end if;
    if p_outcome = 'no_show' and v_current.status <> 'called' then
      raise exception 'NOT_CALLED';
    end if;
    update public.tickets
       set status = p_outcome, finished_at = now()
     where id = v_current.id;
  elsif p_expected_ticket_id is not null then
    -- The ticket we were asked to finish is already gone: stale request.
    return null;
  end if;

  if not v_chair.is_active then
    return null;
  end if;

  select t.id into v_next
    from public.tickets t
   where t.salon_id = v_chair.salon_id
     and t.service_date = v_today
     and t.status = 'waiting'
   order by t.token_number
   limit 1
   for update skip locked;

  if v_next is null then
    return null;
  end if;

  update public.tickets
     set status = 'called', chair_id = p_chair_id, called_at = now()
   where id = v_next;
  return v_next;
end;
$$;

-- Fixed-window rate limiter. Returns true while the bucket is within p_limit.
create or replace function public.hit_rate_limit(
  p_bucket         text,
  p_limit          int,
  p_window_seconds int
) returns boolean
language plpgsql
set search_path = public
as $$
declare
  v_count int;
begin
  insert into public.rate_limits as r (bucket, count, reset_at)
  values (p_bucket, 1, now() + make_interval(secs => p_window_seconds))
  on conflict (bucket) do update set
    count    = case when r.reset_at <= now() then 1 else r.count + 1 end,
    reset_at = case when r.reset_at <= now()
                    then now() + make_interval(secs => p_window_seconds)
                    else r.reset_at end
  returning r.count into v_count;

  if random() < 0.01 then
    delete from public.rate_limits where reset_at < now() - interval '1 hour';
  end if;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.join_queue(uuid, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.advance_chair(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.hit_rate_limit(text, int, int) from public, anon, authenticated;
grant execute on function public.join_queue(uuid, text, text, text, text, boolean) to service_role;
grant execute on function public.advance_chair(uuid, uuid, text) to service_role;
grant execute on function public.hit_rate_limit(text, int, int) to service_role;

-- ---------------------------------------------------------------------------
-- Realtime & storage
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table public.tickets, public.chairs, public.salons;

insert into storage.buckets (id, name, public)
values ('logos', 'logos', true)
on conflict (id) do nothing;
