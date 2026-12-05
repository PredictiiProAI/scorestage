-- Trafic pe pagina publică: fără date personale (doar un cod aleator per dispozitiv).
-- Nu se adaugă în publicația Realtime, ca să nu declanșeze reîncărcări la public.
create table if not exists public.page_visits (
  competition_id uuid not null references public.competitions (id) on delete cascade,
  visitor_id text not null,
  bucket timestamptz not null,
  page text not null default 'public',
  source text,
  device text,
  views integer not null default 0,
  clubs text[] not null default '{}',
  fav_entries integer not null default 0,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (competition_id, bucket, visitor_id, page)
);
create index if not exists page_visits_last_seen_idx on public.page_visits (competition_id, last_seen);
alter table public.page_visits enable row level security;
revoke all on table public.page_visits from anon, authenticated;

create or replace function public.ss_track(
  p_competition uuid, p_visitor text, p_page text, p_source text, p_device text,
  p_view integer, p_clubs text[], p_fav_entries integer
)
returns void
language sql
security invoker
set search_path = public
as $$
  insert into public.page_visits (competition_id, visitor_id, bucket, page, source, device, views, clubs, fav_entries)
  values (p_competition, p_visitor, date_bin('5 minutes', now(), timestamptz '2000-01-01'), p_page, p_source, p_device,
          p_view, coalesce(p_clubs, '{}'), coalesce(p_fav_entries, 0))
  on conflict (competition_id, bucket, visitor_id, page) do update
     set views = public.page_visits.views + excluded.views,
         last_seen = now(),
         clubs = excluded.clubs,
         fav_entries = excluded.fav_entries;
$$;

create or replace function public.ss_traffic_stats(p_competition uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with v as (
    select *, (bucket at time zone 'Europe/Chisinau')::date as d
      from public.page_visits where competition_id = p_competition
  ),
  pub as (select * from v where page = 'public'),
  latest as (
    select distinct on (visitor_id) visitor_id, source, device, clubs, fav_entries
      from pub order by visitor_id, last_seen desc
  ),
  last_day as (select max(d) as d from pub)
  select jsonb_build_object(
    'live_public', (select count(distinct visitor_id) from pub where last_seen > now() - interval '3 minutes'),
    'live_tv', (select count(distinct visitor_id) from v where page = 'tv' and last_seen > now() - interval '3 minutes'),
    'unique_total', (select count(distinct visitor_id) from pub),
    'views_total', (select coalesce(sum(views), 0) from pub),
    'peak', (select jsonb_build_object('n', n, 'at', bucket) from (
               select bucket, count(distinct visitor_id) as n from pub group by bucket order by n desc, bucket desc limit 1) p),
    'last_day', (select d from last_day),
    'hours', (select coalesce(jsonb_agg(jsonb_build_object('h', h, 'n', n) order by h), '[]'::jsonb) from (
               select date_trunc('hour', bucket) as h, count(distinct visitor_id) as n
                 from pub where d = (select d from last_day) group by 1) x),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('d', d, 'n', n, 'views', views) order by d), '[]'::jsonb) from (
               select d, count(distinct visitor_id) as n, sum(views) as views from pub group by d) x),
    'devices', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (
               select coalesce(device, 'other') as k, count(*) as n from latest group by 1) x),
    'sources', (select coalesce(jsonb_object_agg(k, n), '{}'::jsonb) from (
               select coalesce(source, 'direct') as k, count(*) as n from latest group by 1) x),
    'followers', (select count(*) from latest where cardinality(clubs) > 0 or fav_entries > 0),
    'stars', (select coalesce(sum(cardinality(clubs) + fav_entries), 0) from latest),
    'top_clubs', (select coalesce(jsonb_agg(jsonb_build_object('club', club, 'n', n) order by n desc, club), '[]'::jsonb) from (
               select club, count(*) as n from latest, unnest(clubs) as club group by club order by n desc, club limit 5) x)
  );
$$;

revoke all on function public.ss_track(uuid, text, text, text, text, integer, text[], integer) from public, anon, authenticated;
grant execute on function public.ss_track(uuid, text, text, text, text, integer, text[], integer) to service_role;
revoke all on function public.ss_traffic_stats(uuid) from public, anon, authenticated;
grant execute on function public.ss_traffic_stats(uuid) to service_role;
