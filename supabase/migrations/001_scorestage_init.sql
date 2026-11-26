-- ScoreStage — schema inițială (idempotentă: poate fi rulată de mai multe ori)
-- Rulează în Supabase Dashboard → SQL Editor.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tabele
-- ---------------------------------------------------------------------------
create table if not exists public.competitions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  event_date date,
  location text,
  logo_url text,
  accent_color text not null default '#7c3aed',
  organizer_code text not null,
  judge_join_code text not null,
  num_judges integer not null default 3 check (num_judges between 1 and 50),
  scoring_formula text not null default 'average'
    check (scoring_formula in ('average', 'sum', 'trimmed_average')),
  placement_mode text not null default 'strict_rank'
    check (placement_mode in ('thresholds', 'strict_rank')),
  anomaly_spread_threshold numeric not null default 2,
  active_entry_id uuid,
  status text not null default 'draft' check (status in ('draft', 'live', 'completed')),
  tie_break_order text[] not null default '{}',
  created_at timestamptz not null default now()
);

create unique index if not exists competitions_organizer_code_key on public.competitions (organizer_code);
create unique index if not exists competitions_judge_join_code_key on public.competitions (upper(judge_join_code));

create table if not exists public.criteria (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  name text not null,
  short_name text,
  description text,
  context_hints jsonb not null default '{}'::jsonb,
  scale_labels jsonb not null default '[]'::jsonb,
  min_score numeric not null default 0,
  max_score numeric not null default 10,
  step numeric not null default 0.5 check (step > 0),
  tie_break_priority integer,
  sort_order integer not null default 0
);
create index if not exists criteria_competition_idx on public.criteria (competition_id, sort_order);

create table if not exists public.placement_thresholds (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  label text not null,
  min_score numeric not null,
  max_score numeric not null,
  sort_order integer not null default 0
);
create index if not exists placement_thresholds_competition_idx on public.placement_thresholds (competition_id, sort_order);

create table if not exists public.special_awards (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  name text not null,
  prize_label text,
  formats text[] not null default '{}',
  age_groups text[] not null default '{}',
  levels text[] not null default '{}',
  winner_count integer not null default 1 check (winner_count >= 1),
  sort_order integer not null default 0,
  is_published boolean not null default false
);
create index if not exists special_awards_competition_idx on public.special_awards (competition_id, sort_order);

create table if not exists public.judge_seats (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  seat_number integer not null,
  seat_pin text not null,
  judge_name text,
  judge_title text,
  signature_svg text,
  device_token text,
  status text not null default 'available' check (status in ('available', 'pending', 'approved')),
  last_seen_at timestamptz,
  unique (competition_id, seat_number)
);

create table if not exists public.category_visibility (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  age_group text not null default '',
  level text not null default '',
  format text not null default '',
  visibility text not null default 'live_only' check (visibility in ('live_only', 'desk_ready', 'published')),
  unique (competition_id, age_group, level, format)
);

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  start_number integer,
  run_order integer not null default 0,
  entry_name text not null,
  participants text[] not null default '{}',
  club_name text,
  coach_name text,
  age_group text not null default '',
  level text not null default '',
  format text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'on_floor', 'completed', 'dns', 'postponed', 'reperform')),
  final_score numeric,
  computed_place integer,
  placement_label text,
  is_locked boolean not null default false
);
create index if not exists entries_competition_order_idx on public.entries (competition_id, run_order);
create index if not exists entries_category_idx on public.entries (competition_id, age_group, level, format);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'competitions_active_entry_fk') then
    alter table public.competitions
      add constraint competitions_active_entry_fk
      foreign key (active_entry_id) references public.entries (id) on delete set null;
  end if;
end $$;

create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  entry_id uuid not null references public.entries (id) on delete cascade,
  seat_id uuid not null references public.judge_seats (id) on delete cascade,
  criteria_scores jsonb not null default '{}'::jsonb,
  penalties numeric not null default 0,
  total_score numeric not null default 0,
  notes text,
  submitted_at timestamptz not null default now(),
  unlocked_for_edit boolean not null default false,
  entered_by_desk boolean not null default false,
  unique (entry_id, seat_id)
);
create index if not exists scores_competition_idx on public.scores (competition_id);

create table if not exists public.tie_breaks (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  special_award_id uuid references public.special_awards (id) on delete cascade,
  category_key text not null,
  candidate_entry_ids uuid[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'resolved')),
  votes jsonb not null default '{}'::jsonb,
  winner_entry_id uuid references public.entries (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists tie_breaks_competition_idx on public.tie_breaks (competition_id, status);

-- Alerte trimise de juriu către masa tehnică (ex.: „intrare greșită pe tabletă”)
create table if not exists public.desk_alerts (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references public.competitions (id) on delete cascade,
  seat_id uuid references public.judge_seats (id) on delete cascade,
  entry_id uuid references public.entries (id) on delete set null,
  kind text not null default 'wrong_entry',
  message text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists desk_alerts_competition_idx on public.desk_alerts (competition_id, resolved);

-- ---------------------------------------------------------------------------
-- Aplicare rezultate calculate (apelată doar de server, cu service_role)
-- ---------------------------------------------------------------------------
create or replace function public.ss_apply_results(p_rows jsonb)
returns void
language sql
security invoker
set search_path = public
as $$
  update public.entries e
     set final_score = x.final_score,
         computed_place = x.computed_place,
         placement_label = x.placement_label
    from jsonb_to_recordset(p_rows) as x(id uuid, final_score numeric, computed_place integer, placement_label text)
   where e.id = x.id;
$$;

revoke all on function public.ss_apply_results(jsonb) from public, anon, authenticated;
grant execute on function public.ss_apply_results(jsonb) to service_role;

create or replace function public.ss_cast_vote(p_tie_break uuid, p_seat uuid, p_entry uuid)
returns boolean
language sql
security invoker
set search_path = public
as $$
  with u as (
    update public.tie_breaks t
       set votes = coalesce(t.votes, '{}'::jsonb) || jsonb_build_object(p_seat::text, p_entry::text)
     where t.id = p_tie_break and t.status = 'open' and p_entry = any (t.candidate_entry_ids)
    returning 1
  )
  select exists (select 1 from u);
$$;

revoke all on function public.ss_cast_vote(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.ss_cast_vote(uuid, uuid, uuid) to service_role;

-- ---------------------------------------------------------------------------
-- Securitate: RLS + acces public doar la coloanele ne-sensibile.
-- Toate scrierile trec prin serverul Next.js (service_role ocolește RLS).
-- ---------------------------------------------------------------------------
alter table public.competitions enable row level security;
alter table public.criteria enable row level security;
alter table public.placement_thresholds enable row level security;
alter table public.special_awards enable row level security;
alter table public.judge_seats enable row level security;
alter table public.category_visibility enable row level security;
alter table public.entries enable row level security;
alter table public.scores enable row level security;
alter table public.tie_breaks enable row level security;
alter table public.desk_alerts enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['competitions','criteria','placement_thresholds','special_awards','judge_seats',
                           'category_visibility','entries','scores','tie_breaks','desk_alerts']
  loop
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = 'ss_public_read') then
      execute format('create policy ss_public_read on public.%I for select to anon, authenticated using (true)', t);
    end if;
  end loop;
end $$;

-- Coloane publice (fără coduri, PIN-uri, token-uri, note sau scoruri nepublicate)
grant select (id, name, slug, event_date, location, logo_url, accent_color, num_judges, scoring_formula,
              placement_mode, active_entry_id, status, created_at)
  on public.competitions to anon, authenticated;
grant select on public.criteria to anon, authenticated;
grant select on public.placement_thresholds to anon, authenticated;
grant select (id, competition_id, name, prize_label, formats, age_groups, levels, winner_count, sort_order, is_published)
  on public.special_awards to anon, authenticated;
grant select (id, competition_id, seat_number, judge_name, judge_title, status, last_seen_at)
  on public.judge_seats to anon, authenticated;
grant select on public.category_visibility to anon, authenticated;
grant select (id, competition_id, start_number, run_order, entry_name, participants, club_name, coach_name,
              age_group, level, format, status, is_locked)
  on public.entries to anon, authenticated;
grant select (id, competition_id, entry_id, seat_id, submitted_at, unlocked_for_edit)
  on public.scores to anon, authenticated;
grant select (id, competition_id, special_award_id, category_key, candidate_entry_ids, status, winner_entry_id, created_at)
  on public.tie_breaks to anon, authenticated;
grant select (id, competition_id, seat_id, entry_id, kind, resolved, created_at)
  on public.desk_alerts to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Realtime
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;
  foreach t in array array['competitions','judge_seats','entries','scores','tie_breaks',
                           'category_visibility','special_awards','desk_alerts']
  loop
    if not exists (
      select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;
