create table qor_users (id text primary key, data jsonb not null);
alter table qor_users enable row level security;
