-- 2026-12-10: the guest's e-mail address is now required (booking confirmations are e-mailed).
-- Run this once in the Supabase SQL editor. Safe to run again.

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
  -- the booking confirmation is sent to this address, so it is required
  if v_email is null or char_length(v_email) > 200 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'invalid_email'; end if;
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
