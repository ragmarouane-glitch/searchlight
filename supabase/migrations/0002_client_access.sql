-- Client portal: client users get read-only access to individual projects.
-- Agency staff (workspace_members) keep full access to their workspace; clients see
-- only the projects listed for them here, and nothing else.

alter table projects add column share_link_enabled boolean not null default false;

create table project_clients (
  project_id uuid not null references projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index on project_clients (user_id);
alter table project_clients enable row level security;

create function is_project_client(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from project_clients where project_id = p and user_id = auth.uid());
$$;

create function can_view_project(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_project_client(p)
      or exists (select 1 from projects pr where pr.id = p and is_member(pr.workspace_id));
$$;

-- Staff manage client access for their workspace's projects; clients see their own rows.
create policy "staff manage project clients" on project_clients for all
  using (exists (select 1 from projects pr where pr.id = project_id and is_member(pr.workspace_id)))
  with check (exists (select 1 from projects pr where pr.id = project_id and is_member(pr.workspace_id)));
create policy "clients read own access" on project_clients for select using (user_id = auth.uid());

-- Clients can read (never write) their own project and its data.
create policy "clients read own project" on projects for select using (is_project_client(id));

drop policy "members read snapshots" on rank_snapshots;
create policy "viewers read snapshots" on rank_snapshots for select using (can_view_project(project_id));
drop policy "members read ai runs" on ai_runs;
create policy "viewers read ai runs" on ai_runs for select using (can_view_project(project_id));
drop policy "members read bot hits" on bot_hits;
create policy "viewers read bot hits" on bot_hits for select using (can_view_project(project_id));

-- Clients need their agency's report branding, but nothing else about the workspace.
create view workspace_branding with (security_invoker = false) as
  select w.id, w.report_brand_name, w.report_color
  from workspaces w
  where is_member(w.id)
     or exists (select 1 from projects pr where pr.workspace_id = w.id and is_project_client(pr.id));
