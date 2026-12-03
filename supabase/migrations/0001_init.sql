-- Searchlight initial schema (Supabase / Postgres).
-- Mirrors src/lib/data/repository.ts. Apply with `supabase db push` once the project exists.

create extension if not exists pgcrypto;

create table workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  report_brand_name text not null,
  report_color text not null default '#4f46e5' check (report_color ~* '^#[0-9a-f]{6}$'),
  plan text not null default 'freelancer' check (plan in ('freelancer', 'agency', 'agency_pro')),
  stripe_customer_id text unique,
  created_at timestamptz not null default now()
);

create table workspace_members (
  workspace_id uuid not null references workspaces(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  primary key (workspace_id, user_id)
);

create table projects (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces(id) on delete cascade,
  report_token text not null unique default translate(encode(gen_random_bytes(18), 'base64'), '+/', '-_'),
  name text not null,
  brand jsonb not null,          -- { name, domain, aliases? }
  competitors jsonb not null default '[]'::jsonb,
  country text not null default 'US',
  language text not null default 'en',
  keywords text[] not null default '{}',
  prompts text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index on projects (workspace_id);

create table rank_snapshots (
  id bigint generated always as identity primary key,
  project_id uuid not null references projects(id) on delete cascade,
  taken_at timestamptz not null default now(),
  ranks jsonb not null           -- RankResult[]
);
create index on rank_snapshots (project_id, taken_at desc);

create table ai_runs (
  id bigint generated always as identity primary key,
  project_id uuid not null references projects(id) on delete cascade,
  engine text not null,
  prompt text not null,
  run int not null,
  answer text not null,
  citations text[] not null default '{}',
  analysis jsonb not null,       -- AnswerAnalysis
  fetched_at timestamptz not null default now()
);
create index on ai_runs (project_id, fetched_at desc);

-- Shared cache: the same prompt on the same engine and country is asked once a day
-- for all customers who track it.
create table ai_answer_cache (
  engine text not null,
  country text not null,
  prompt_hash text not null,
  run int not null,
  day date not null,
  answer text not null,
  citations text[] not null default '{}',
  primary key (engine, country, prompt_hash, run, day)
);

create table bot_hits (
  id bigint generated always as identity primary key,
  project_id uuid not null references projects(id) on delete cascade,
  user_agent text not null,
  path text not null,
  referrer text,
  at timestamptz not null default now()
);
create index on bot_hits (project_id, at desc);

-- Row-level security: members see only their workspaces. The server uses the
-- service role for background jobs and the collect endpoint.
alter table workspaces enable row level security;
alter table workspace_members enable row level security;
alter table projects enable row level security;
alter table rank_snapshots enable row level security;
alter table ai_runs enable row level security;
alter table bot_hits enable row level security;
alter table ai_answer_cache enable row level security;

create function is_member(ws uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from workspace_members where workspace_id = ws and user_id = auth.uid());
$$;

create policy "members read workspace" on workspaces for select using (is_member(id));
create policy "owners update workspace" on workspaces for update using (
  exists (select 1 from workspace_members m where m.workspace_id = id and m.user_id = auth.uid() and m.role = 'owner')
);
create policy "members read membership" on workspace_members for select using (is_member(workspace_id));
create policy "members manage projects" on projects for all using (is_member(workspace_id)) with check (is_member(workspace_id));
create policy "members read snapshots" on rank_snapshots for select using (
  exists (select 1 from projects p where p.id = project_id and is_member(p.workspace_id))
);
create policy "members read ai runs" on ai_runs for select using (
  exists (select 1 from projects p where p.id = project_id and is_member(p.workspace_id))
);
create policy "members read bot hits" on bot_hits for select using (
  exists (select 1 from projects p where p.id = project_id and is_member(p.workspace_id))
);
-- ai_answer_cache: no policies, so only the service role can read or write it.
