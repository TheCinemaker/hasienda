-- 2026-12-10: remembers when the booking confirmation e-mail was sent, so it is never sent twice by accident.
-- Run once in the Supabase SQL editor. Safe to run again.
alter table public.bookings add column if not exists confirmation_sent_at timestamptz;
