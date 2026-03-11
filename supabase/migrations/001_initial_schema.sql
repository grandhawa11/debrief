create table users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  name text,
  image text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table service_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  provider text not null,
  access_token_enc bytea not null,
  refresh_token_enc bytea,
  token_iv bytea not null,
  expires_at timestamptz,
  provider_metadata jsonb default '{}',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique(user_id, provider)
);

create table debriefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id) on delete cascade,
  status text not null default 'gathering',
  time_range_start timestamptz not null,
  time_range_end timestamptz not null,
  scope jsonb default '{}',
  raw_context text,
  claude_response text,
  error text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table action_items (
  id uuid primary key default gen_random_uuid(),
  debrief_id uuid references debriefs(id) on delete cascade,
  bucket text not null,
  type text not null,
  title text not null,
  description text,
  source_meeting text,
  source_url text,
  target jsonb not null default '{}',
  suggested_content text,
  status text not null default 'pending',
  user_edit text,
  execution_result jsonb,
  executed_at timestamptz,
  created_at timestamptz default now()
);

create table user_settings (
  user_id uuid primary key references users(id) on delete cascade,
  default_jira_projects text[] default '{}',
  default_slack_channels text[] default '{}',
  default_time_range text default 'today',
  granola_api_key_enc bytea,
  granola_key_iv bytea,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_debriefs_user on debriefs(user_id, created_at desc);
create index idx_action_items_debrief on action_items(debrief_id);
create index idx_connections_user on service_connections(user_id);
