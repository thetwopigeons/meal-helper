-- Meal helper: run this once in Supabase (SQL Editor > New query > paste > Run).
-- One row per kind of data (recipes, kitchen, staples, week plan...) for each signed-in person.

create table if not exists public.user_data (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

alter table public.user_data enable row level security;

drop policy if exists "Own data: read" on public.user_data;
drop policy if exists "Own data: add" on public.user_data;
drop policy if exists "Own data: change" on public.user_data;
drop policy if exists "Own data: delete" on public.user_data;

create policy "Own data: read" on public.user_data for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own data: add" on public.user_data for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own data: change" on public.user_data for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own data: delete" on public.user_data for delete to authenticated using ((select auth.uid()) = user_id);
