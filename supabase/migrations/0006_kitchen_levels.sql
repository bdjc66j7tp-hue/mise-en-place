-- Mise en Place kitchen levels: Beginner, Novice, Line Cook, Chef.
-- Imported recipes keep the creator's own difficulty wording; this sorts it
-- into one of the four levels for the gallery filter. Keep in step with lib/level.ts.

create or replace function public.recipe_level(d text)
returns text
language sql
immutable
as $$
  with s as (select regexp_replace(lower(trim(coalesce(d, ''))), '\s+', ' ', 'g') as v)
  select case
    when v = '' then null
    -- exact wording first
    when v in ('chef','advanced','expert','very hard','very difficult','professional','master') then 'chef'
    when v in ('line cook','hard','difficult','challenging','a challenge','more effort','showing off','medium-hard','tricky') then 'line-cook'
    when v in ('novice','medium','moderate','intermediate','not too tricky','easy-medium','easy to medium','average','some skill') then 'novice'
    when v in ('beginner','very easy','super easy','easy peasy','easy','simple','quick and easy','quick & easy','effortless','basic') then 'beginner'
    -- then wording that contains a known word, hardest level first
    when v ~ '(chef|advanced|expert|very hard|very difficult|professional|master)' then 'chef'
    when v ~ '(line cook|hard|difficult|challenging|a challenge|more effort|showing off|tricky)' then 'line-cook'
    when v ~ '(novice|medium|moderate|intermediate|average|some skill)' then 'novice'
    when v ~ '(beginner|easy|simple|effortless|basic)' then 'beginner'
    else null
  end
  from s
$$;

-- One page of public recipes matching the search and filters, plus the total count.
create or replace function public.search_recipes(
  p_query       text    default null,   -- words; every word must appear somewhere
  p_tags        text[]  default null,   -- every tag must be on the recipe (any case)
  p_difficulty  text    default null,
  p_max_minutes integer default null,   -- prep + cook
  p_ids         uuid[]  default null,   -- limit to these recipes (e.g. the member's saved ones)
  p_limit       integer default 24,
  p_offset      integer default 0
)
returns table (
  id uuid, title text, description text, prep_time text, cook_time text,
  servings text, difficulty text, tags jsonb, photo_url text,
  source_url text, source_name text, created_at timestamptz, total_count bigint
)
language sql
stable
security invoker
as $$
  with words as (
    select w from regexp_split_to_table(lower(trim(coalesce(p_query, ''))), '\s+') as w
    where w <> ''
  ),
  matches as (
    select r.*,
      lower(concat_ws(' ', r.title, r.description, r.source_name,
        r.tags::text, r.ingredients::text)) as haystack,
      (case when jsonb_typeof(r.tags::jsonb) = 'array'
            then (select coalesce(array_agg(lower(trim(t))), '{}') from jsonb_array_elements_text(r.tags::jsonb) t)
            else '{}'::text[] end) as tags_lc,
      nullif(coalesce(public.recipe_minutes(r.prep_time), 0) + coalesce(public.recipe_minutes(r.cook_time), 0), 0) as minutes
    from public.recipes r
    where r.visibility = 'public'
      and (p_ids is null or r.id = any(p_ids))
  )
  select m.id::uuid, m.title::text, m.description::text, m.prep_time::text, m.cook_time::text,
         m.servings::text, m.difficulty::text, m.tags::jsonb, m.photo_url::text,
         m.source_url::text, m.source_name::text, m.created_at::timestamptz,
         count(*) over () as total_count
  from matches m
  where not exists (select 1 from words where position(words.w in m.haystack) = 0)
    and (p_tags is null or cardinality(p_tags) = 0
         or m.tags_lc @> (select array_agg(lower(trim(t))) from unnest(p_tags) t))
    and (p_difficulty is null or public.recipe_level(m.difficulty) = p_difficulty)
    and (p_max_minutes is null or (m.minutes is not null and m.minutes <= p_max_minutes))
  order by m.created_at desc
  limit least(greatest(p_limit, 1), 100)
  offset greatest(p_offset, 0)
$$;

-- Most-used tags and the difficulty levels, for the filter chips.
create or replace function public.gallery_facets(p_tag_limit integer default 60)
returns json
language sql
stable
security invoker
as $$
  select json_build_object(
    'tags', (
      select coalesce(json_agg(tag order by n desc, tag), '[]'::json) from (
        select lower(trim(t)) as tag, count(*) as n
        from public.recipes r,
             jsonb_array_elements_text(case when jsonb_typeof(r.tags::jsonb) = 'array' then r.tags::jsonb else '[]'::jsonb end) t
        where r.visibility = 'public' and trim(t) <> ''
        group by 1
        order by n desc, tag
        limit p_tag_limit
      ) x
    ),
    'difficulties', (
      select coalesce(json_agg(d order by o), '[]'::json) from (
        select distinct public.recipe_level(difficulty) as d,
               array_position(array['beginner','novice','line-cook','chef'], public.recipe_level(difficulty)) as o
        from public.recipes
        where visibility = 'public' and public.recipe_level(difficulty) is not null
      ) y
    )
  )
$$;

grant execute on function public.recipe_level(text) to anon, authenticated;
