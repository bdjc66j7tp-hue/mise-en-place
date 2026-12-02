-- 0002_source_name.sql
-- Stores the original creator of an imported recipe (a person's name or an
-- @handle) so the site can credit them by name next to the link to the
-- original post. Nullable; existing recipes are unaffected.
alter table public.recipes add column if not exists source_name text;
