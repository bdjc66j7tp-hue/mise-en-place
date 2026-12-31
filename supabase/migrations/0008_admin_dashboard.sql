-- Admin dashboard: data for the admin's eyes only, plus member-support edits.
--
-- Every function below checks that the person calling it is an admin
-- (profiles.is_admin) before returning anything, so the data stays private
-- even if someone finds the function. Admin edits to other members' profiles
-- and recipes are allowed by extra rules and written to an audit log.

-- ── Who is an admin? ─────────────────────────────────────────────
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false)
$$;

grant execute on function public.is_admin() to authenticated;

-- ── Overview numbers ────────────────────────────────────────────
create or replace function public.admin_overview()
returns json
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;

  select json_build_object(
    'members', json_build_object(
      'total',     (select count(*) from auth.users),
      'today',     (select count(*) from auth.users where created_at >= date_trunc('day', now() at time zone 'America/Vancouver') at time zone 'America/Vancouver'),
      'week',      (select count(*) from auth.users where created_at >= now() - interval '7 days'),
      'month',     (select count(*) from auth.users where created_at >= now() - interval '30 days'),
      'active_week', (select count(*) from auth.users where last_sign_in_at >= now() - interval '7 days'),
      'public_profiles', (select count(*) from public.profiles where is_public)
    ),
    'waitlist', json_build_object(
      'total', (select count(*) from public.waitlist),
      'week',  (select count(*) from public.waitlist where created_at >= now() - interval '7 days')
    ),
    'recipes', json_build_object(
      'total',   (select count(*) from public.recipes),
      'public',  (select count(*) from public.recipes where visibility = 'public'),
      'private', (select count(*) from public.recipes where visibility = 'private'),
      'draft',   (select count(*) from public.recipes where visibility = 'draft'),
      'week',    (select count(*) from public.recipes where created_at >= now() - interval '7 days'),
      'no_photo', (select count(*) from public.recipes where visibility = 'public' and coalesce(photo_url, '') = ''),
      'no_level', (select count(*) from public.recipes where visibility = 'public' and public.recipe_level(difficulty) is null),
      'by_source', (
        select coalesce(json_object_agg(src, n), '{}'::json) from (
          select case
                   when source_url ilike '%instagram.com%' then 'Instagram'
                   when source_url ilike '%tiktok.com%' then 'TikTok'
                   when source_url ilike '%youtube.com%' or source_url ilike '%youtu.be%' then 'YouTube'
                   when coalesce(source_url, '') = '' then 'Typed in or photo'
                   else 'Website'
                 end as src,
                 count(*) as n
          from public.recipes group by 1
        ) s
      )
    ),
    'engagement', json_build_object(
      'hearts_total',   (select count(*) from public.favorites),
      'hearts_week',    (select count(*) from public.favorites where created_at >= now() - interval '7 days'),
      'comments_total', (select count(*) from public.comments),
      'comments_week',  (select count(*) from public.comments where created_at >= now() - interval '7 days'),
      'imports_week',   (select count(*) from public.usage_events where kind = 'import' and created_at >= now() - interval '7 days'),
      'meal_plans_week',(select count(*) from public.usage_events where kind = 'meal_planner' and created_at >= now() - interval '7 days')
    ),
    -- Last 30 days, one row per day (Vancouver time), for the charts.
    'daily', (
      select json_agg(json_build_object(
        'day', d::date,
        'signups',  (select count(*) from auth.users u where (u.created_at at time zone 'America/Vancouver')::date = d::date),
        'recipes',  (select count(*) from public.recipes r where (r.created_at at time zone 'America/Vancouver')::date = d::date),
        'hearts',   (select count(*) from public.favorites f where (f.created_at at time zone 'America/Vancouver')::date = d::date),
        'waitlist', (select count(*) from public.waitlist w where (w.created_at at time zone 'America/Vancouver')::date = d::date)
      ) order by d)
      from generate_series(
        (now() at time zone 'America/Vancouver')::date - 29,
        (now() at time zone 'America/Vancouver')::date,
        interval '1 day') d
    ),
    'top_saved', (
      select coalesce(json_agg(t), '[]'::json) from (
        select r.id, r.title, count(f.id) as hearts
        from public.recipes r join public.favorites f on f.recipe_id = r.id
        group by r.id, r.title order by hearts desc, r.title limit 10
      ) t
    ),
    'most_active', (
      select coalesce(json_agg(t), '[]'::json) from (
        select * from (
          select p.id, p.display_name,
                 (select count(*) from public.recipes r where r.user_id = p.id) as recipes,
                 (select count(*) from public.favorites f where f.user_id = p.id) as hearts,
                 (select count(*) from public.comments c where c.user_id = p.id) as comments
          from public.profiles p
        ) a
        where recipes + hearts + comments > 0
        order by recipes + hearts + comments desc
        limit 10
      ) t
    )
  ) into result;

  return result;
end;
$$;

-- ── Members list ────────────────────────────────────────────────
create or replace function public.admin_members(
  p_search text default null,
  p_limit  integer default 50,
  p_offset integer default 0
)
returns table (
  id uuid, email text, display_name text, joined timestamptz, last_visit timestamptz,
  sign_in_method text, is_public boolean, is_admin boolean,
  recipes bigint, drafts bigint, saved bigint, comments bigint, total_count bigint
)
language plpgsql
stable
security definer
set search_path = public, auth
as $$
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;

  return query
  select u.id, u.email::text, p.display_name::text, u.created_at, u.last_sign_in_at,
         coalesce(u.raw_app_meta_data->>'provider', 'email')::text,
         coalesce(p.is_public, false), coalesce(p.is_admin, false),
         (select count(*) from public.recipes r where r.user_id = u.id and r.visibility <> 'draft'),
         (select count(*) from public.recipes r where r.user_id = u.id and r.visibility = 'draft'),
         (select count(*) from public.favorites f where f.user_id = u.id),
         (select count(*) from public.comments c where c.user_id = u.id),
         count(*) over ()
  from auth.users u
  left join public.profiles p on p.id = u.id
  where p_search is null or p_search = ''
     or u.email ilike '%' || p_search || '%'
     or p.display_name ilike '%' || p_search || '%'
  order by u.created_at desc
  limit least(greatest(p_limit, 1), 500)
  offset greatest(p_offset, 0);
end;
$$;

-- ── One member, for the support page ────────────────────────────
create or replace function public.admin_member(p_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = public, auth
as $$
declare
  result json;
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;

  select json_build_object(
    'account', (
      select json_build_object(
        'id', u.id, 'email', u.email, 'joined', u.created_at, 'last_visit', u.last_sign_in_at,
        'sign_in_method', coalesce(u.raw_app_meta_data->>'provider', 'email'),
        'email_confirmed', u.email_confirmed_at is not null
      ) from auth.users u where u.id = p_id
    ),
    'profile', (select row_to_json(p) from public.profiles p where p.id = p_id),
    'recipes', (
      select coalesce(json_agg(json_build_object(
        'id', r.id, 'title', r.title, 'visibility', r.visibility, 'photo_url', r.photo_url,
        'created_at', r.created_at, 'source_url', r.source_url
      ) order by r.created_at desc), '[]'::json)
      from public.recipes r where r.user_id = p_id
    ),
    'recent_comments', (
      select coalesce(json_agg(json_build_object(
        'id', c.id, 'content', c.content, 'created_at', c.created_at, 'recipe_id', c.recipe_id
      ) order by c.created_at desc), '[]'::json)
      from (select * from public.comments where user_id = p_id order by created_at desc limit 20) c
    ),
    'saved_count', (select count(*) from public.favorites where user_id = p_id),
    'usage_week', json_build_object(
      'imports', (select count(*) from public.usage_events where user_id = p_id and kind = 'import' and created_at >= now() - interval '7 days'),
      'meal_plans', (select count(*) from public.usage_events where user_id = p_id and kind = 'meal_planner' and created_at >= now() - interval '7 days')
    ),
    'admin_history', (
      select coalesce(json_agg(json_build_object(
        'action', a.action, 'target_type', a.target_type, 'target_id', a.target_id,
        'details', a.details, 'created_at', a.created_at
      ) order by a.created_at desc), '[]'::json)
      from (select * from public.admin_actions where member_id = p_id order by created_at desc limit 30) a
    )
  ) into result;

  return result;
end;
$$;

-- ── Audit log of admin changes ──────────────────────────────────
create table if not exists public.admin_actions (
  id bigint generated always as identity primary key,
  admin_id uuid not null references auth.users (id),
  member_id uuid references auth.users (id) on delete set null,
  action text not null,            -- e.g. 'update', 'delete'
  target_type text not null,       -- 'profile', 'recipe', 'comment'
  target_id text not null,
  details jsonb,                   -- which fields changed
  created_at timestamptz not null default now()
);

alter table public.admin_actions enable row level security;

drop policy if exists "Admins read the admin log" on public.admin_actions;
create policy "Admins read the admin log"
  on public.admin_actions for select to authenticated
  using (public.is_admin());

-- Writes an entry whenever an admin changes someone else's profile, recipe or comment.
create or replace function public.log_admin_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_j jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  old_j jsonb := to_jsonb(old);
  row_j jsonb := coalesce(new_j, old_j);
  owner uuid;
  changed jsonb;
begin
  if not public.is_admin() then
    return coalesce(new, old);
  end if;

  owner := (case when tg_table_name = 'profiles' then row_j ->> 'id' else row_j ->> 'user_id' end)::uuid;

  if owner is null or owner = auth.uid() then
    return coalesce(new, old);       -- the admin's own content: no log needed
  end if;

  if tg_op = 'UPDATE' then
    select coalesce(jsonb_object_agg(k, jsonb_build_object('from', old_j -> k, 'to', new_j -> k)), '{}'::jsonb)
      into changed
    from jsonb_object_keys(new_j) k
    where new_j -> k is distinct from old_j -> k;
  else
    changed := jsonb_build_object('deleted', old_j);
  end if;

  insert into public.admin_actions (admin_id, member_id, action, target_type, target_id, details)
  values (auth.uid(), owner, lower(tg_op),
          case tg_table_name when 'profiles' then 'profile' when 'recipes' then 'recipe' else 'comment' end,
          row_j ->> 'id', changed);

  return coalesce(new, old);
end;
$$;

drop trigger if exists log_admin_profile_change on public.profiles;
create trigger log_admin_profile_change after update on public.profiles
  for each row execute function public.log_admin_change();

drop trigger if exists log_admin_recipe_change on public.recipes;
create trigger log_admin_recipe_change after update or delete on public.recipes
  for each row execute function public.log_admin_change();

drop trigger if exists log_admin_comment_change on public.comments;
create trigger log_admin_comment_change after delete on public.comments
  for each row execute function public.log_admin_change();

-- ── Let admins help members ─────────────────────────────────────
-- Extra rules: an admin may read every recipe (including drafts), fix any
-- profile or recipe, and remove comments. Members' own rules are unchanged.
drop policy if exists "Admins read all recipes" on public.recipes;
create policy "Admins read all recipes"
  on public.recipes for select to authenticated
  using (public.is_admin());

drop policy if exists "Admins update any recipe" on public.recipes;
create policy "Admins update any recipe"
  on public.recipes for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins update any profile" on public.profiles;
create policy "Admins update any profile"
  on public.profiles for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Admins delete any comment" on public.comments;
create policy "Admins delete any comment"
  on public.comments for delete to authenticated
  using (public.is_admin());

-- An admin can't take admin rights away from, or give them to, anyone through the
-- site: is_admin only changes by running SQL in Supabase.
create or replace function public.protect_admin_flag()
returns trigger
language plpgsql
as $$
begin
  if new.is_admin is distinct from old.is_admin and auth.uid() is not null then
    new.is_admin := old.is_admin;
  end if;
  return new;
end;
$$;

drop trigger if exists protect_admin_flag on public.profiles;
create trigger protect_admin_flag before update on public.profiles
  for each row execute function public.protect_admin_flag();

grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_members(text, integer, integer) to authenticated;
grant execute on function public.admin_member(uuid) to authenticated;

-- ── Visitor stats (our own, anonymous) ──────────────────────────
-- One row per page view. No names or emails: a random visitor id kept in the
-- visitor's browser, the page, where they came from, rough location (from
-- the connection, worked out by the host), device type and time on page.
create table if not exists public.page_views (
  id bigint generated always as identity primary key,
  visitor_id text not null,
  session_id text not null,
  path text not null,
  referrer_host text,
  country text,
  region text,
  city text,
  device text,
  member boolean not null default false,
  seconds integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists page_views_time on public.page_views (created_at desc);
create index if not exists page_views_visitor on public.page_views (visitor_id, created_at desc);

alter table public.page_views enable row level security;

drop policy if exists "Admins read page views" on public.page_views;
create policy "Admins read page views"
  on public.page_views for select to authenticated
  using (public.is_admin());

-- The site records views only through these two functions, which keep the data tidy.
create or replace function public.track_view(
  p_visitor text, p_session text, p_path text, p_referrer text,
  p_country text, p_region text, p_city text, p_device text, p_member boolean
)
returns bigint
language sql
security definer
set search_path = public
as $$
  insert into public.page_views (visitor_id, session_id, path, referrer_host, country, region, city, device, member)
  values (left(p_visitor, 64), left(p_session, 64), left(p_path, 300), nullif(left(p_referrer, 200), ''),
          nullif(left(p_country, 80), ''), nullif(left(p_region, 80), ''), nullif(left(p_city, 120), ''),
          nullif(left(p_device, 20), ''), coalesce(p_member, false))
  returning id
$$;

create or replace function public.track_time(p_id bigint, p_visitor text, p_seconds integer)
returns void
language sql
security definer
set search_path = public
as $$
  update public.page_views
     set seconds = least(greatest(seconds, coalesce(p_seconds, 0)), 3600)   -- cap at an hour per page
   where id = p_id and visitor_id = p_visitor and created_at > now() - interval '6 hours'
$$;

grant execute on function public.track_view(text, text, text, text, text, text, text, text, boolean) to anon, authenticated;
grant execute on function public.track_time(bigint, text, integer) to anon, authenticated;

create or replace function public.admin_visitor_summary(p_days integer default 30)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
  result json;
begin
  if not public.is_admin() then
    raise exception 'admins only';
  end if;

  with v as (select * from public.page_views where created_at >= since),
  sessions as (
    select session_id, min(created_at) as started, count(*) as pages, sum(seconds) as secs,
           (array_agg(referrer_host order by created_at))[1] as first_referrer
    from v group by session_id
  )
  select json_build_object(
    'days', least(greatest(p_days, 1), 365),
    'views', (select count(*) from v),
    'visits', (select count(*) from sessions),
    'visitors', (select count(distinct visitor_id) from v),
    'member_views', (select count(*) from v where member),
    'avg_seconds', (select coalesce(round(avg(secs)), 0) from sessions),
    'pages_per_visit', (select coalesce(round(avg(pages)::numeric, 1), 0) from sessions),
    'daily', (
      select json_agg(json_build_object(
        'day', d::date,
        'visitors', (select count(distinct visitor_id) from v where (v.created_at at time zone 'America/Vancouver')::date = d::date),
        'views', (select count(*) from v where (v.created_at at time zone 'America/Vancouver')::date = d::date)
      ) order by d)
      from generate_series((since at time zone 'America/Vancouver')::date, (now() at time zone 'America/Vancouver')::date, interval '1 day') d
    ),
    'top_countries', (select coalesce(json_agg(t), '[]'::json) from (select coalesce(country, 'Unknown') as name, count(distinct visitor_id) as n from v group by 1 order by n desc limit 15) t),
    'top_regions',   (select coalesce(json_agg(t), '[]'::json) from (select concat_ws(', ', region, country) as name, count(distinct visitor_id) as n from v where region is not null group by 1 order by n desc limit 15) t),
    'top_cities',    (select coalesce(json_agg(t), '[]'::json) from (select concat_ws(', ', city, region, country) as name, count(distinct visitor_id) as n from v where city is not null group by 1 order by n desc limit 15) t),
    'top_pages',     (select coalesce(json_agg(t), '[]'::json) from (select path as name, count(*) as n, round(avg(seconds)) as avg_seconds from v group by 1 order by n desc limit 20) t),
    'referrers',     (select coalesce(json_agg(t), '[]'::json) from (select coalesce(first_referrer, 'Direct / typed in') as name, count(*) as n from sessions group by 1 order by n desc limit 15) t),
    'devices',       (select coalesce(json_agg(t), '[]'::json) from (select coalesce(device, 'Unknown') as name, count(distinct visitor_id) as n from v group by 1 order by n desc) t)
  ) into result;

  return result;
end;
$$;

grant execute on function public.admin_visitor_summary(integer) to authenticated;
