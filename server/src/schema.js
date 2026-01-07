import { query } from './db.js'

const schemaSql = `
create extension if not exists pgcrypto;

create table if not exists users (
    id uuid primary key default gen_random_uuid(),
    login_id text not null unique,
    username text,
    height_cm int,
    target_weight numeric(5,2),
    start_weight numeric(5,2),
    created_at timestamptz not null default now()
  );

  create table if not exists daily_records (
    id bigserial primary key,
    user_id uuid not null references users(id) on delete cascade,
    record_date date not null,
    weight numeric(5,2) not null,
    body_fat numeric(4,1),
    waist numeric(5,2),
    hip numeric(5,2),
    leg numeric(5,2),
    exercise_note text,
    diet_note text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, record_date)
  );

  create index if not exists idx_daily_records_user_date on daily_records(user_id, record_date);

  create table if not exists teams (
    id uuid primary key default gen_random_uuid(),
    name text not null,
    invite_code text not null unique,
    start_date date not null,
    duration_days int not null,
    created_by uuid not null references users(id) on delete restrict,
    created_at timestamptz not null default now()
  );

  create table if not exists team_members (
    id bigserial primary key,
    team_id uuid not null references teams(id) on delete cascade,
    user_id uuid not null references users(id) on delete cascade,
    initial_weight numeric(5,2),
    joined_at timestamptz not null default now(),
    unique (team_id, user_id)
  );

  create index if not exists idx_team_members_team on team_members(team_id);
  create index if not exists idx_team_members_user on team_members(user_id);

  alter table users add column if not exists current_team_id uuid references teams(id) on delete set null;
`

export async function ensureSchema() {
  await query(schemaSql)
}
