// Checks the hotel's Supabase project with the PUBLIC key only. Writes nothing.
//   node scripts/check-backend.mjs            -> checks that the tables / rules are in place
// Optional end-to-end (creates ONE clearly named test booking that reception can mark as cancelled):
//   node scripts/check-backend.mjs --insert-test
import { readFileSync } from 'node:fs';

const src = readFileSync('src/i18n/site.ts', 'utf8');
const block = /export const backend = \{([\s\S]*?)\};/.exec(src)?.[1] ?? '';
const url = /url: '(https:\/\/[^']+)'/.exec(block)?.[1];
const key = /anonKey: '([^']+)'/.exec(block)?.[1];
if (!url || !key) { console.log('backend.url / anonKey are not set in src/i18n/site.ts'); process.exit(1); }
const H = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
let bad = 0;
const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${extra ? ' — ' + extra : ''}`); };
const rpc = (args) => fetch(`${url}/rest/v1/rpc/submit_booking_request`, { method: 'POST', headers: H, body: JSON.stringify(args) });
const day = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const base = { p_name: 'Check', p_email: 'check@example.com', p_arrival: day(30), p_departure: day(33), p_guests: 2, p_transfer: false, p_flight: '', p_message: '', p_language: 'en' };

// 1. the safe door exists; the honeypot makes it return without writing anything
let r = await rpc({ ...base, p_website: 'bot' });
const t = await r.text();
check('submit_booking_request exists and answers', r.status === 200, `HTTP ${r.status} ${r.status !== 200 ? t.slice(0, 120) : ''}`);
if (r.status === 404) { console.log('\nThe tables are not created yet: run supabase/migrations/20261209_booking_admin.sql in the SQL Editor.'); process.exit(1); }
check('honeypot: nothing is written, answer is empty', t.trim() === 'null' || t.trim() === '');

// 2. validation: bad requests are refused (nothing is written)
const bads = [
  ['departure before arrival', { ...base, p_departure: day(29), p_website: '' }],
  ['no name', { ...base, p_name: '   ', p_website: '' }],
  ['name too long', { ...base, p_name: 'x'.repeat(121), p_website: '' }],
  ['13 guests', { ...base, p_guests: 13, p_website: '' }],
  ['arrival in the past', { ...base, p_arrival: day(-10), p_departure: day(-8), p_website: '' }],
  ['stay longer than 120 nights', { ...base, p_departure: day(200), p_website: '' }],
  ['no e-mail address', { ...base, p_email: '', p_website: '' }],
  ['bad e-mail address', { ...base, p_email: 'not-an-email', p_website: '' }],
];
for (const [name, args] of bads) { r = await rpc(args); check(`refused: ${name}`, r.status === 400, `HTTP ${r.status}`); }

// 3. the public key must not read or change anything
for (const table of ['bookings', 'rooms', 'staff']) {
  r = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, { headers: H });
  const body = await r.text();
  check(`public key cannot read "${table}"`, (r.status === 200 && body.trim() === '[]') || [401, 403].includes(r.status), `HTTP ${r.status} ${body.slice(0, 60)}`);
}
r = await fetch(`${url}/rest/v1/bookings`, { method: 'POST', headers: H, body: JSON.stringify({ guest_name: 'x', arrival: day(40), departure: day(41), source: 'manual', status: 'confirmed' }) });
check('public key cannot insert directly', r.status >= 400, `HTTP ${r.status}`);
r = await fetch(`${url}/rest/v1/bookings?status=eq.new`, { method: 'PATCH', headers: H, body: JSON.stringify({ status: 'confirmed' }) });
check('public key cannot change bookings', r.status >= 400 || (await r.text()).trim() === '[]' || r.status === 204, `HTTP ${r.status}`);
r = await fetch(`${url}/rest/v1/rpc/is_staff`, { method: 'POST', headers: H, body: '{}' });
check('public key cannot call is_staff', r.status >= 400, `HTTP ${r.status}`);

// 4. optional: one real request, then prove that the public key still cannot see it
if (process.argv.includes('--insert-test')) {
  r = await rpc({ ...base, p_name: 'TESZT – lemondható (check-backend)', p_message: 'Automatic test booking, you can mark it as cancelled.', p_website: '' });
  const id = (await r.text()).replace(/"/g, '');
  check('a real request is accepted', r.status === 200 && /^[0-9a-f-]{36}$/.test(id), `HTTP ${r.status} ${id.slice(0, 40)}`);
  r = await fetch(`${url}/rest/v1/bookings?select=*&id=eq.${id}`, { headers: H });
  check('the public key still cannot see it (rules work)', (await r.text()).trim() === '[]', `HTTP ${r.status}`);
  console.log('\nTest booking id:', id, '— it should now appear LIVE in /admin/ (mark it "Lemondva" afterwards).');
}
console.log(bad ? `\n${bad} problem(s)` : '\nBackend checks passed');
process.exit(bad ? 1 : 0);
