-- 2026-12-11: two-way guest e-mail messaging linked to bookings (Resend Inbound + /admin/ Inbox).
-- Safe to run more than once in the Supabase SQL Editor.

create table if not exists public.booking_messages (
  id                uuid primary key default gen_random_uuid(),
  booking_id        uuid references public.bookings(id) on delete set null,
  created_at        timestamptz not null default now(),
  direction         text not null check (direction in ('inbound', 'outbound')),
  from_email        text not null,
  to_email          text not null,
  subject           text not null default '',
  body_text         text not null default '',
  resend_email_id   text unique,
  message_id_header text,
  read_at           timestamptz
);

create index if not exists booking_messages_booking_created_idx
  on public.booking_messages (booking_id, created_at);

create index if not exists booking_messages_unread_idx
  on public.booking_messages (created_at desc)
  where direction = 'inbound' and read_at is null;

alter table public.booking_messages enable row level security;

drop policy if exists messages_staff_select on public.booking_messages;
create policy messages_staff_select on public.booking_messages
  for select to authenticated
  using ((select public.is_staff()));

drop policy if exists messages_staff_insert on public.booking_messages;
create policy messages_staff_insert on public.booking_messages
  for insert to authenticated
  with check ((select public.is_staff()));

drop policy if exists messages_staff_update on public.booking_messages;
create policy messages_staff_update on public.booking_messages
  for update to authenticated
  using ((select public.is_staff()))
  with check ((select public.is_staff()));

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'booking_messages'
  ) then
    alter publication supabase_realtime add table public.booking_messages;
  end if;
end $$;
