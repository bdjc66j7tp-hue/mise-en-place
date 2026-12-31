-- Draft and private recipes, and who saved what, were readable by anyone
-- through the database's public interface (not on the site itself).
-- Replace the read rules with: public recipes for everyone; your own drafts,
-- private recipes and saves for you; everything for site admins.

do $$
declare p record;
begin
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'recipes' and cmd = 'SELECT' loop
    execute format('drop policy %I on public.recipes', p.policyname);
  end loop;
  for p in select policyname from pg_policies
           where schemaname = 'public' and tablename = 'favorites' and cmd = 'SELECT' loop
    execute format('drop policy %I on public.favorites', p.policyname);
  end loop;
end $$;

alter table public.recipes enable row level security;
alter table public.favorites enable row level security;

create policy "Read public recipes, your own, or any as admin"
  on public.recipes for select
  using (visibility = 'public' or user_id = auth.uid() or public.is_admin());

create policy "Read your own saves, or any as admin"
  on public.favorites for select
  using (user_id = auth.uid() or public.is_admin());
