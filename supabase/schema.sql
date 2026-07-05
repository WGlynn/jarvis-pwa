-- Jarvis PWA schema. Paste this into the Supabase SQL editor and run it once.

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text default '',
  type text default 'note',
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('user','assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists memories_user_idx on public.memories (user_id, updated_at desc);
create index if not exists messages_user_idx on public.messages (user_id, created_at);

alter table public.memories enable row level security;
alter table public.messages enable row level security;

-- Each user can only see/manage their own rows. The server uses the service-role
-- key (bypasses RLS) and scopes every query by the verified user_id; the browser
-- client uses its own JWT and these policies to read its own history.
create policy "own memories" on public.memories
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own messages" on public.messages
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
