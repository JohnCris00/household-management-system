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
create table expense(
  expense_id bigint generated always as identity primary key,
  paid_by bigint not null references member,
  category text not null, description text default '',
  total_amount numeric(12,2) not null check (total_amount > 0),
  expense_date date not null default current_date);
create table expense_split(
  split_id bigint generated always as identity primary key,
  expense_id bigint not null references expense on delete cascade,
  member_id bigint not null references member,
  amount_owed numeric(12,2) not null check (amount_owed >= 0),
  is_settled boolean not null default false,
  unique (expense_id, member_id));
create table chore(
  chore_id bigint generated always as identity primary key,
  title text not null,
  assigned_to bigint not null references member,
  verified_by bigint references member,
  due_date date not null,
  status text not null default 'Pending' check (status in ('Pending','Done','Verified')));
create table inventory_item(
  item_id bigint generated always as identity primary key,
  household_id bigint not null references household on delete cascade,
  name text not null, quantity int not null default 0 check (quantity >= 0),
  unit text default 'pcs', location text default '',
  reorder_level int not null default 1);
create table restock(
  restock_id bigint generated always as identity primary key,
  item_id bigint not null references inventory_item on delete cascade,
  expense_id bigint references expense,
  qty_added int not null check (qty_added > 0),
  restock_date date not null default current_date);

create table expense_comment(
  comment_id bigint generated always as identity primary key,
  expense_id bigint not null references expense on delete cascade,
  member_id bigint not null references member,
  body text not null check (char_length(body) between 1 and 500),
  is_concern boolean not null default false,
  created_at timestamptz not null default now());

