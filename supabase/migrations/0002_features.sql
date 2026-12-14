create table if not exists public.recurring_rules (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, account_id uuid not null references public.accounts on delete cascade, description text not null, amount numeric(18,2) not null check (amount > 0), type text not null check (type in ('in','out')), category text not null default 'Lainnya', day_of_month smallint not null check (day_of_month between 1 and 28), created_at timestamptz not null default now());
alter table public.recurring_rules enable row level security;
drop policy if exists recurring_rules_own on public.recurring_rules;
create policy recurring_rules_own on public.recurring_rules for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, auth as $$
begin delete from auth.users where id = auth.uid(); end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
