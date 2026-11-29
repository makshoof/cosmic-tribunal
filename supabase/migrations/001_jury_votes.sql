-- Optional jury persistence for The Cosmic Tribunal.
-- Apply in the Supabase SQL editor. The application writes only with the service role.

create table if not exists public.jury_votes (
  id uuid primary key default gen_random_uuid(),
  session_id text not null unique,
  sentence text not null check (sentence in ('redemption', 'probation', 'warning')),
  created_at timestamptz not null default now()
);

alter table public.jury_votes enable row level security;

-- No anon policies. The browser never receives the service role key.
-- Aggregates are read by the Next.js server and returned without session identifiers.
