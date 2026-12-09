# Booking backend – setup (about 15 minutes)

The reception admin (`/admin/`) and the saving of booking requests need the hotel's **own** Supabase project.
Never use another client's project for this.

## 1. Create the project
1. Sign in at supabase.com with the account made for this hotel only.
2. New project: name `aurora-hacienda`, region **Central EU (Frankfurt)** (the privacy text says "servers in Germany"),
   a strong database password (keep it in a password manager, not in this repo).
3. **Plan:** the Free plan pauses a project after about a week without activity. A hotel should use **Pro**
   (about 25 USD/month) so that booking requests are never lost to a paused database.

## 2. Create the tables and rules
Open **SQL Editor** and run the files in `migrations/` in this exact order (paste the whole file, press **Run**):

1. `migrations/20261209_booking_admin.sql` — rooms, staff, bookings table, double-booking protection, RLS access rules, `submit_booking_request`, and realtime updates.
2. `migrations/20261209b_availability.sql` — read-only `room_availability` and `full_nights` functions for the public website.
3. `migrations/20261210_confirmation_sent.sql` — `confirmation_sent_at` column so confirmation e-mails are never sent twice.
4. `migrations/20261210_require_email.sql` — requires a valid guest e-mail in `submit_booking_request`.
5. `migrations/20261211_booking_messages.sql` — `booking_messages` table, RLS, and realtime for the two-way inbox.

## 3. Reception login
1. **Authentication → Providers → Email:** keep email login on; turn **"Allow new users to sign up" OFF**
   (Authentication → Sign In / Providers → "Allow new users to sign up").
2. **Authentication → Users → Add user:** the reception's email address + a password, tick "Auto Confirm User".
3. **SQL Editor:** `insert into public.staff (email) values ('the-reception-email@example.com');`
   (lowercase). Only emails in this list can see anything, even if someone else had an account.

## 4. Connect the website
**Project Settings → API:** copy the **Project URL** and the **publishable (anon) key** into `src/i18n/site.ts`:

```ts
export const backend = { url: 'https://xxxx.supabase.co', anonKey: 'sb_publishable_...' };
```
Both are public by design. The **service_role / secret key must never be put anywhere in this project.**
Then build and publish the site. The privacy text switches on by itself once `backend.url` is set.

## 5. Test
- Open `/admin/`, sign in. Send a test booking request from the website (with dates): it appears in the admin
  within a second, with a sound and a yellow banner, without reloading.
- Confirm it: it turns green in the calendar. Try to confirm another request for the same room and dates:
  the admin refuses it.
- Delete the test bookings afterwards (Table editor → bookings).

## What reception sees
A month calendar (yellow = new request, green = confirmed), a list of new requests, and one window per booking:
dates, guests, transfer yes/no and flight, e-mail, message, room, visa and insurance ticks, note.
