-- Run in Supabase: SQL Editor > New query > paste > Run
create table household(
  household_id bigint generated always as identity primary key,
  name text not null, address text default '', created_at timestamptz default now());
create table member(
  member_id bigint generated always as identity primary key,
  household_id bigint not null references household on delete cascade,
  full_name text not null, email text not null unique,
  role text not null default 'member' check (role in ('owner','member')),
  password_hash text);
