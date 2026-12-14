-- Target tabungan
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  name text not null,
  target_amount numeric(18,2) not null check (target_amount > 0),
  saved_amount numeric(18,2) not null default 0 check (saved_amount >= 0),
  deadline date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goals_user_idx on public.goals (user_id, created_at);
alter table public.goals enable row level security;
drop policy if exists goals_own on public.goals;
create policy goals_own on public.goals for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop trigger if exists goals_updated_at on public.goals;
create trigger goals_updated_at before update on public.goals for each row execute function public.set_updated_at();
