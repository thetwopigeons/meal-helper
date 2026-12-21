-- Meal helper: household sharing. Run once in Supabase (SQL Editor > New query > paste > Run).
-- Everyone in a household sees and edits the same recipes, kitchen, week plan and shopping list.
-- People are added by email; they sign in with their own email link.

create table if not exists public.households (
  id uuid primary key,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  email text not null check (email = lower(email)),
  added_by uuid default auth.uid(),
  added_at timestamptz not null default now(),
  primary key (household_id, email)
);

create table if not exists public.household_data (
  household_id uuid not null references public.households (id) on delete cascade,
  key text not null,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (household_id, key)
);

-- Households the signed-in person belongs to (by their sign-in email).
create or replace function public.my_households() returns setof uuid
language sql stable security definer set search_path = public as $$
  select household_id from public.household_members where email = lower(auth.jwt() ->> 'email')
$$;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.household_data enable row level security;

drop policy if exists "See my households" on public.households;
drop policy if exists "Create a household" on public.households;
create policy "See my households" on public.households for select to authenticated
  using (id in (select public.my_households()) or created_by = (select auth.uid()));
create policy "Create a household" on public.households for insert to authenticated
  with check (created_by = (select auth.uid()));

drop policy if exists "See members" on public.household_members;
drop policy if exists "Add members" on public.household_members;
drop policy if exists "Remove members" on public.household_members;
create policy "See members" on public.household_members for select to authenticated
  using (household_id in (select public.my_households()));
create policy "Add members" on public.household_members for insert to authenticated
  with check (
    household_id in (select public.my_households())
    or household_id in (select id from public.households where created_by = (select auth.uid()))
  );
create policy "Remove members" on public.household_members for delete to authenticated
  using (household_id in (select public.my_households()));

drop policy if exists "Use household data" on public.household_data;
create policy "Use household data" on public.household_data for all to authenticated
  using (household_id in (select public.my_households()))
  with check (household_id in (select public.my_households()));

grant select, insert on public.households to authenticated;
grant select, insert, delete on public.household_members to authenticated;
grant select, insert, update, delete on public.household_data to authenticated;
grant select, insert, update, delete on public.user_data to authenticated;
grant execute on function public.my_households() to authenticated;
