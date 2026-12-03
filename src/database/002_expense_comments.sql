-- Run this ONCE in Supabase SQL Editor if you already ran schema.sql before the comments feature.
create table if not exists expense_comment(
  comment_id bigint generated always as identity primary key,
  expense_id bigint not null references expense on delete cascade,
  member_id bigint not null references member,
  body text not null check (char_length(body) between 1 and 500),
  is_concern boolean not null default false,
  created_at timestamptz not null default now());
alter table expense_comment enable row level security;
