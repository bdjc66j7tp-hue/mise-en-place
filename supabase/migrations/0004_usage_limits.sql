-- Daily usage limits for features that cost money (recipe import, AI meal planner).
-- The app logs one row per use and counts the last 24 hours before allowing more.

create table if not exists public.usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('import', 'meal_planner')),
  created_at timestamptz not null default now()
);

create index if not exists usage_events_user_kind_time
  on public.usage_events (user_id, kind, created_at desc);

alter table public.usage_events enable row level security;

-- Members can log and count only their own use.
drop policy if exists "Members insert own usage" on public.usage_events;
create policy "Members insert own usage"
  on public.usage_events for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "Members read own usage" on public.usage_events;
create policy "Members read own usage"
  on public.usage_events for select to authenticated
  using (user_id = auth.uid());
