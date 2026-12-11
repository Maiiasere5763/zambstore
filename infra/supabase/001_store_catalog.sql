-- Migration: ZambStore Catalog Table & RLS Policies
create table if not exists public.store_catalog (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.store_catalog enable row level security;

-- Leitura pública do catálogo para vitrine, desktop launcher e app Android
drop policy if exists "Public read store_catalog" on public.store_catalog;
create policy "Public read store_catalog"
  on public.store_catalog
  for select
  to anon, authenticated
  using (true);

-- Escrita permitida apenas para administradores autenticados via Supabase Auth
drop policy if exists "Authenticated insert store_catalog" on public.store_catalog;
create policy "Authenticated insert store_catalog"
  on public.store_catalog
  for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated update store_catalog" on public.store_catalog;
create policy "Authenticated update store_catalog"
  on public.store_catalog
  for update
  to authenticated
  using (true)
  with check (true);
