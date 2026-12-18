-- OFFSEASON accounts: each signed-in athlete's finished workouts, goals and maxes.
-- Every row belongs to one user, and only that user can read or change it.
-- Tables are prefixed offseason_ because the hosted project is shared with
-- another app (the Skyler battle feed); nothing here touches its tables.

create table public.offseason_workouts (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  session_id text not null check (length(session_id) between 1 and 200),
  completed_at timestamptz not null,
  entry jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, session_id)
);

create table public.offseason_goals (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  id text not null check (length(id) between 1 and 100),
  goal jsonb not null,
  deleted boolean not null default false,
  updated_at timestamptz not null,
  primary key (user_id, id)
);

create table public.offseason_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  maxes jsonb,
  updated_at timestamptz not null default now()
);

alter table public.offseason_workouts enable row level security;
alter table public.offseason_goals enable row level security;
alter table public.offseason_settings enable row level security;

revoke all on public.offseason_workouts, public.offseason_goals, public.offseason_settings from anon;
grant select, insert, update, delete on public.offseason_workouts, public.offseason_goals, public.offseason_settings to authenticated;

create policy "own workouts: read" on public.offseason_workouts for select to authenticated using ((select auth.uid()) = user_id);
create policy "own workouts: add" on public.offseason_workouts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own workouts: change" on public.offseason_workouts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own workouts: remove" on public.offseason_workouts for delete to authenticated using ((select auth.uid()) = user_id);

create policy "own goals: read" on public.offseason_goals for select to authenticated using ((select auth.uid()) = user_id);
create policy "own goals: add" on public.offseason_goals for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own goals: change" on public.offseason_goals for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own goals: remove" on public.offseason_goals for delete to authenticated using ((select auth.uid()) = user_id);

create policy "own settings: read" on public.offseason_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "own settings: add" on public.offseason_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own settings: change" on public.offseason_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own settings: remove" on public.offseason_settings for delete to authenticated using ((select auth.uid()) = user_id);
