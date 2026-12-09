-- Aurora Hacienda: booking requests + reception admin.
-- Applied to the hotel's own Supabase project (never to another client's project).
--
-- Who can do what:
--   * the public website can ONLY call submit_booking_request() (no table access at all)
--   * reception (an email listed in public.staff, signed in) can read and change everything
--   * nobody else can read a single row
--
-- After applying: add the reception login (Authentication -> Add user) and run:
--   insert into public.staff (email) values ('reception@example.com');

create extension if not exists btree_gist;

-- ---------- rooms ----------
create table public.rooms (
  id   int primary key,
  name text not null,
  sort int  not null
);
insert into public.rooms (id, name, sort) values
  (1, 'Kleopátra', 1), (2, 'Diana', 2), (3, 'II. Erzsébet', 3), (4, 'Hatsepszut', 4);

-- ---------- reception logins ----------
create table public.staff (email text primary key check (email = lower(email)));

create or replace function public.is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (select 1 from public.staff s where s.email = lower(coalesce(auth.jwt() ->> 'email', '')));
$$;
revoke all on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- ---------- bookings ----------
create type public.booking_status as enum ('new', 'confirmed', 'declined', 'cancelled');

create table public.bookings (
  id           uuid primary key default gen_random_uuid(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  source       text not null default 'web' check (source in ('web', 'manual')),
  status       public.booking_status not null default 'new',
  guest_name   text not null check (char_length(guest_name) between 1 and 120),
  email        text check (email is null or char_length(email) <= 200),
  phone        text check (phone is null or char_length(phone) <= 60),
  arrival      date not null,
  departure    date not null,
  guests       int  not null default 2 check (guests between 1 and 12),
  transfer     boolean not null default false,
  flight       text check (flight is null or char_length(flight) <= 200),
  message      text check (message is null or char_length(message) <= 2000),
  language     text not null default 'en' check (char_length(language) <= 5),
  room_id      int references public.rooms (id),
  visa_ok      boolean not null default false,
  insurance_ok boolean not null default false,
  note         text check (note is null or char_length(note) <= 2000),
  constraint stay_dates check (departure > arrival),
  -- a room can never be confirmed twice for overlapping nights (departure day is free again)
  constraint no_double_booking exclude using gist (
    room_id with =,
    daterange(arrival, departure, '[)') with &&
  ) where (status = 'confirmed' and room_id is not null)
);
create index bookings_arrival_idx on public.bookings (arrival);
create index bookings_status_idx on public.bookings (status);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

-- ---------- row level security ----------
alter table public.rooms    enable row level security;
alter table public.staff    enable row level security; -- no policy: not readable through the API
alter table public.bookings enable row level security;

create policy rooms_staff_read on public.rooms for select to authenticated using (public.is_staff());
create policy bookings_staff_read   on public.bookings for select to authenticated using (public.is_staff());
create policy bookings_staff_insert on public.bookings for insert to authenticated with check (public.is_staff() and source = 'manual');
create policy bookings_staff_update on public.bookings for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy bookings_staff_delete on public.bookings for delete to authenticated using (public.is_staff());

-- ---------- the only door for the public website ----------
create or replace function public.submit_booking_request(
  p_name      text,
  p_email     text,
  p_arrival   date,
  p_departure date,
  p_guests    int,
  p_transfer  boolean,
  p_flight    text,
  p_message   text,
  p_language  text,
  p_website   text default ''   -- honeypot: real visitors never fill this in
)
returns uuid
language plpgsql security definer
set search_path = public
as $$
declare
  v_id uuid;
  v_email text := nullif(btrim(coalesce(p_email, '')), '');
begin
  if coalesce(p_website, '') <> '' then
    return null; -- bot: pretend it worked
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 120 then raise exception 'invalid_name'; end if;
  if p_arrival is null or p_departure is null or p_departure <= p_arrival then raise exception 'invalid_dates'; end if;
  if p_arrival < current_date - 1 or p_departure - p_arrival > 120 then raise exception 'invalid_dates'; end if;
  if p_guests is null or p_guests not between 1 and 12 then raise exception 'invalid_guests'; end if;
  if v_email is not null and (char_length(v_email) > 200 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$') then raise exception 'invalid_email'; end if;
  -- simple flood protection
  if (select count(*) from public.bookings where source = 'web' and created_at > now() - interval '10 minutes') >= 30 then
    raise exception 'too_many_requests';
  end if;
  if v_email is not null and (select count(*) from public.bookings where lower(email) = lower(v_email) and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'too_many_requests';
  end if;

  insert into public.bookings (source, guest_name, email, arrival, departure, guests, transfer, flight, message, language)
  values ('web', btrim(p_name), v_email, p_arrival, p_departure, p_guests, coalesce(p_transfer, false),
          left(nullif(btrim(coalesce(p_flight, '')), ''), 200),
          left(nullif(btrim(coalesce(p_message, '')), ''), 2000),
          left(coalesce(nullif(btrim(p_language), ''), 'en'), 5))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.submit_booking_request(text, text, date, date, int, boolean, text, text, text, text) from public;
grant execute on function public.submit_booking_request(text, text, date, date, int, boolean, text, text, text, text) to anon, authenticated;

-- ---------- live updates for the admin ----------
alter publication supabase_realtime add table public.bookings;
