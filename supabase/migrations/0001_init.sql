create extension if not exists pgcrypto;
create or replace function public.set_updated_at() returns trigger language plpgsql as $$ begin new.updated_at = now(); return new; end $$;

create table if not exists public.profiles (id uuid primary key references auth.users on delete cascade, name text, username text, avatar_url text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.accounts (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, name text not null, kind text not null check (kind in ('bca','mandiri','bri','bni','ewallet','cash')), created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.transactions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, account_id uuid not null references public.accounts on delete cascade, tx_date date not null, description text not null, amount numeric(18,2) not null check (amount > 0), type text not null check (type in ('in','out')), category text not null default 'Lainnya', hash text not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique (user_id, hash));
create table if not exists public.category_rules (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, keyword text not null, category text not null, created_at timestamptz not null default now(), unique (user_id, keyword));
create table if not exists public.budgets (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, category text not null, month date not null, limit_amount numeric(18,2) not null check (limit_amount > 0), unique (user_id, category, month));
create table if not exists public.tasks (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, title text not null, status text not null default 'todo' check (status in ('todo','in_progress','done')), priority smallint not null default 2 check (priority between 1 and 3), category text not null default 'Personal', due_at timestamptz, recurrence text, notes text, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create table if not exists public.activities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users on delete cascade, kind text not null check (kind in ('run','read','watch','note')), title text, distance_km numeric(6,2), duration_min numeric(7,1), pages int, rating smallint check (rating between 1 and 5), note text, activity_date date not null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());

create index if not exists tx_user_date_idx on public.transactions (user_id, tx_date desc);
create index if not exists tasks_user_status_idx on public.tasks (user_id, status, due_at);
create index if not exists act_user_date_idx on public.activities (user_id, activity_date desc);

do $$ declare t text; begin
  foreach t in array array['profiles','accounts','transactions','tasks','activities'] loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
  foreach t in array array['accounts','transactions','category_rules','budgets','tasks','activities'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "%s_own" on public.%I', t, t);
    execute format('create policy "%s_own" on public.%I for all using (auth.uid() = user_id) with check (auth.uid() = user_id)', t, t);
  end loop;
end $$;
alter table public.profiles enable row level security;
drop policy if exists profiles_own on public.profiles;
create policy profiles_own on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);

create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, username, avatar_url)
  values (new.id, new.raw_user_meta_data->>'name', new.raw_user_meta_data->>'user_name', new.raw_user_meta_data->>'avatar_url')
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
