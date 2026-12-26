-- VikKreative: align categories with the design brief and re-label the existing projects.
-- Safe to run more than once. Run it in the Supabase SQL editor after site-structure.sql.

-- 1. Fix the capital letters of categories you already have, then make sure the six brief categories exist (in this order).
update public.categories set name = 'Brand Identity' where parent_id is null and lower(name) = 'brand identity' and name <> 'Brand Identity';
update public.categories set name = 'Web Design' where parent_id is null and lower(name) = 'web design' and name <> 'Web Design';

insert into public.categories (name, parent_id, sort_order)
select v.name, null, v.ord
from (values
  ('Product Design / UI/UX', 1), ('Graphic Design', 2), ('Brand Identity', 3),
  ('Motion Design', 4), ('Web Design', 5), ('3D Design', 6)
) as v(name, ord)
where not exists (select 1 from public.categories c where c.parent_id is null and lower(c.name) = lower(v.name));

-- 2. Move the existing projects into those categories.
update public.projects set category = 'Product Design / UI/UX' where lower(category) in ('mobile app', 'product design');
update public.projects set category = 'Web Design' where lower(category) in ('web design', 'e-commerce');
update public.projects set category = 'Brand Identity' where lower(category) = 'brand identity';

-- 3. Remove the old category names that no projects use any more.
delete from public.categories c
where c.parent_id is null
  and lower(c.name) in ('mobile app', 'e-commerce', 'product design')
  and not exists (select 1 from public.projects p where p.category = c.name);

select category, count(*) from public.projects group by category order by 1;
