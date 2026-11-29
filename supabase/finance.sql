create table if not exists public.finance (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.projects(id) on delete set null,
  title text not null,
  client text not null default '',
  amount numeric(14,2) not null default 0 check (amount >= 0),
  currency text not null default 'NGN',
  date date not null default current_date,
  status text not null default 'paid' check (status in ('paid', 'pending')),
  tools text[] not null default '{}',
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists finance_date_idx on public.finance (date);

alter table public.finance enable row level security;

do $$ begin if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'finance' and policyname = 'finance admin all') then create policy "finance admin all" on public.finance for all to authenticated using (public.is_admin()) with check (public.is_admin()); end if; end $$;

select 'finance table ready' as result;
