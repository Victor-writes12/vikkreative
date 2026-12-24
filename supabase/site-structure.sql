-- Run this once in Supabase: SQL Editor > New query > paste all > Run. Safe to run again.
-- Adds: categories and sub categories, featured projects, video thumbnails, extra case study blocks and SEO fields.

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  parent_id uuid references public.categories(id) on delete cascade,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create unique index if not exists categories_name_uq on public.categories (coalesce(parent_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(name));

alter table public.categories enable row level security;

do $$ begin
  execute 'drop policy if exists "categories public read" on public.categories';
  execute 'create policy "categories public read" on public.categories for select using (true)';
  execute 'drop policy if exists "categories admin all" on public.categories';
  if to_regprocedure('public.has_perm(text)') is not null then
    execute 'create policy "categories admin all" on public.categories for all to authenticated using (public.has_perm(''projects'')) with check (public.has_perm(''projects''))';
  else
    execute 'create policy "categories admin all" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin())';
  end if;
end $$;

alter table public.projects add column if not exists subcategory text not null default '';
alter table public.projects add column if not exists featured boolean not null default false;
alter table public.projects add column if not exists thumb_video boolean not null default false;
alter table public.projects add column if not exists blocks jsonb not null default '[]'::jsonb;
alter table public.projects add column if not exists seo_title text not null default '';
alter table public.projects add column if not exists seo_description text not null default '';

select 'site structure ready' as result;
