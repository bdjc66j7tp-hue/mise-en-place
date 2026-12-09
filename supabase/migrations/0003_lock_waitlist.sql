-- Lock down the waitlist table.
-- Before this, anyone with the site's public key could read every waitlist email.
-- After this, only signed-in accounts marked is_admin in profiles can read it.

-- 1. Remove every existing policy on the waitlist table (including the open "read" one)
do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'waitlist'
  loop
    execute format('drop policy %I on public.waitlist', p.policyname);
  end loop;
end $$;

-- 2. Make sure row level security is on (with no policies, nobody can read anything)
alter table public.waitlist enable row level security;

-- 3. Admins only can read it
create policy "Admins can read the waitlist"
  on public.waitlist
  for select
  to authenticated
  using (exists (select 1 from public.profiles where id = auth.uid() and is_admin));
