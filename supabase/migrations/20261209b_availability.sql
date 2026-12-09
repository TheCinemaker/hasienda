-- Aurora Hacienda: live availability for the public website.
-- Two read-only doors for the website. They return only numbers and dates, never a name, an e-mail or a booking.
-- Only CONFIRMED stays count as taken: open requests do not block the calendar (otherwise anyone could fill it
-- with fake requests); reception still decides every request in the admin.

-- How many rooms are free for the WHOLE stay (same room every night). Departure day is free again.
create or replace function public.room_availability(p_arrival date, p_departure date)
returns int
language plpgsql stable security definer
set search_path = public
as $$
begin
  if p_arrival is null or p_departure is null or p_departure <= p_arrival
     or p_arrival < current_date - 1 or p_departure - p_arrival > 120 or p_arrival > current_date + 730 then
    raise exception 'invalid_dates';
  end if;
  return (
    select count(*)::int from public.rooms r
    where not exists (
      select 1 from public.bookings b
      where b.status = 'confirmed' and b.room_id = r.id
        and daterange(b.arrival, b.departure, '[)') && daterange(p_arrival, p_departure, '[)')
    )
  );
end;
$$;

-- The nights (from p_from up to, not including, p_to) on which every room is taken.
create or replace function public.full_nights(p_from date, p_to date)
returns setof date
language plpgsql stable security definer
set search_path = public
as $$
begin
  if p_from is null or p_to is null or p_to <= p_from or p_to - p_from > 430 or p_from < current_date - 1 then
    raise exception 'invalid_dates';
  end if;
  return query
    select n::date
    from generate_series(p_from, p_to - 1, interval '1 day') as n
    where (
      select count(distinct b.room_id) from public.bookings b
      where b.status = 'confirmed' and b.room_id is not null and b.arrival <= n::date and n::date < b.departure
    ) >= (select count(*) from public.rooms);
end;
$$;

revoke all on function public.room_availability(date, date) from public;
revoke all on function public.full_nights(date, date) from public;
grant execute on function public.room_availability(date, date) to anon, authenticated;
grant execute on function public.full_nights(date, date) to anon, authenticated;
