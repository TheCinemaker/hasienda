// Native date fields follow the browser's language, so the site uses its own calendar in the page language.
// With the booking backend set up, the calendars also know which nights are fully booked, and the booking
// sheet says straight away whether a room is free for the chosen stay (only confirmed stays count as taken).
import flatpickr from 'flatpickr';
import { Hungarian } from 'flatpickr/dist/l10n/hu.js';
import { German } from 'flatpickr/dist/l10n/de.js';
import { French } from 'flatpickr/dist/l10n/fr.js';
import { Italian } from 'flatpickr/dist/l10n/it.js';
import { Spanish } from 'flatpickr/dist/l10n/es.js';
import { Russian } from 'flatpickr/dist/l10n/ru.js';
import { Arabic } from 'flatpickr/dist/l10n/ar.js';

const locales: Record<string, any> = { hu: Hungarian, de: German, fr: French, it: Italian, es: Spanish, ru: Russian, ar: Arabic };

const pad = (v: number) => String(v).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const nextDay = (d: Date) => addDays(d, 1);

/* ---------- availability from the hotel's booking system (read-only, numbers and dates only) ---------- */
const bookForm = document.getElementById('book-form') as HTMLFormElement | null;
const backendUrl = bookForm?.dataset.backendUrl || '';
const backendKey = bookForm?.dataset.backendKey || '';

const rpc = async <T>(fn: string, body: Record<string, string>): Promise<T | null> => {
  if (!backendUrl || !backendKey) return null;
  try {
    const r = await fetch(`${backendUrl}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      body: JSON.stringify(body),
      signal: AbortSignal.timeout?.(8000),
      headers: { 'Content-Type': 'application/json', apikey: backendKey, Authorization: `Bearer ${backendKey}` },
    });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null; // no answer: the site simply works as before, reception decides
  }
};

// nights on which every room is taken, as YYYY-MM-DD
const fullNights = new Set<string>();
const firstFullFrom = (arrival: Date) => {
  let first: string | null = null;
  for (const n of fullNights) if (n >= iso(arrival) && (!first || n < first)) first = n;
  return first;
};

export function initDatePickers() {
  const lang = document.documentElement.lang;
  const shown = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', year: 'numeric' });

  const options = (extra: Record<string, unknown>) => ({
    locale: locales[lang] || 'default',
    disableMobile: true,
    dateFormat: 'Y-m-d', // submitted value
    altInput: true,
    altInputClass: 'date-field',
    altFormat: 'shown',
    ariaDateFormat: 'shown',
    formatDate: (d: Date, format: string) => (format === 'Y-m-d' ? iso(d) : shown.format(d)),
    ...extra,
  });

  const pickers: any[] = [];

  document.querySelectorAll<HTMLFormElement>('#bar, #book-form').forEach((form) => {
    const arrival = form.querySelector<HTMLInputElement>('input[name="arrival"]');
    const departure = form.querySelector<HTMLInputElement>('input[name="departure"]');
    if (!arrival || !departure) return;
    let inFp: any;
    const out = flatpickr(
      departure,
      options({
        minDate: nextDay(new Date()),
        // a stay cannot run through a fully booked night; leaving on that morning is fine
        disable: [
          (d: Date) => {
            const a = inFp?.selectedDates[0];
            const stop = a ? firstFullFrom(a) : null;
            return !!stop && iso(d) > stop;
          },
        ],
        // with nothing chosen yet, open on the first month that can be selected
        onOpen: (_: Date[], __: string, fp: any) => { if (!fp.selectedDates.length) fp.jumpToDate(fp.config.minDate); },
      })
    ) as any;
    inFp = flatpickr(
      arrival,
      options({
        minDate: 'today',
        disable: [(d: Date) => fullNights.has(iso(d))],
        onChange: ([d]: Date[]) => {
          if (!d) return;
          out.set('minDate', nextDay(d)); // departure is always after arrival
          const stop = firstFullFrom(d);
          const chosen = out.selectedDates[0];
          if (chosen && (chosen <= d || (stop && iso(chosen) > stop))) out.clear();
          if (!out.selectedDates[0]) out.jumpToDate(nextDay(d));
          out.redraw();
        },
      })
    );
    pickers.push(inFp, out);
  });

  // one request for the next 14 months; the calendars redraw when it arrives
  const today = new Date();
  void rpc<string[]>('full_nights', { p_from: iso(today), p_to: iso(addDays(today, 425)) }).then((nights) => {
    if (!nights?.length) return;
    nights.forEach((n) => fullNights.add(n));
    pickers.forEach((fp) => fp.redraw());
  });

  initAvailabilityNote();
}

/* ---------- "is there a room?" note in the booking sheet ---------- */
const GUESTS_PER_ROOM = 3; // every room takes 2-3 guests (owner, 2026-12-09)

function initAvailabilityNote() {
  const note = document.getElementById('avail');
  if (!bookForm || !note || !backendUrl) return;
  const fields = bookForm.elements as any;
  let asked = '';

  const update = async () => {
    const arrival = fields.arrival.value as string;
    const departure = fields.departure.value as string;
    const guests = Math.max(1, Number(fields.guests?.value) || 2);
    const roomsNeeded = Math.ceil(guests / GUESTS_PER_ROOM);
    const key = `${arrival}|${departure}|${guests}`;
    if (key === asked) return;
    asked = key;
    if (!arrival || !departure || departure <= arrival) {
      note.hidden = true;
      delete bookForm.dataset.full;
      return;
    }
    const free = await rpc<number>('room_availability', { p_arrival: arrival, p_departure: departure });
    if (key !== asked) return; // the dates changed while waiting
    if (typeof free !== 'number') {
      note.hidden = true; // unknown: let the request through, reception decides
      delete bookForm.dataset.full;
      return;
    }
    const none = free < roomsNeeded;
    const text = free < 1 ? note.dataset.none : none ? note.dataset.few : note.dataset.ok;
    note.textContent = (text || '').replace('{max}', String(free * GUESTS_PER_ROOM));
    note.classList.toggle('is-none', none);
    note.hidden = false;
    if (none) bookForm.dataset.full = '1';
    else delete bookForm.dataset.full;
  };

  bookForm.addEventListener('change', (e) => {
    const name = (e.target as HTMLInputElement).name;
    if (name === 'arrival' || name === 'departure' || name === 'guests') void update();
  });
  // filled in from the hero bar or a shared link: check as soon as the sheet opens
  new MutationObserver(() => void update()).observe(document.getElementById('book-modal')!, { attributes: true, attributeFilter: ['class'] });
}

/* ---------- estimated price in the inquiry form (from the owner's price list; no server needed) ---------- */
function initEstimate() {
  const note = document.getElementById('estimate');
  if (!bookForm || !note) return;
  let periods: { from: string; to: string; usd: number }[] = [];
  try {
    periods = JSON.parse(note.dataset.rates || '[]');
  } catch {
    return;
  }
  const fields = bookForm.elements as any;
  const lang = document.documentElement.lang || 'en';
  const nextDay = (iso: string) => {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + 1);
    return d.toISOString().slice(0, 10);
  };

  const update = () => {
    const arrival = fields.arrival.value as string;
    const departure = fields.departure.value as string;
    const guests = Math.max(1, Number(fields.guests?.value) || 2);
    note.hidden = true;
    if (!arrival || !departure || departure <= arrival) return;
    let total = 0;
    let nights = 0;
    // each night costs the rate of the period that night falls in
    for (let day = arrival; day < departure; day = nextDay(day)) {
      const p = periods.find((x) => x.from <= day && day <= x.to);
      if (!p) return; // outside the published price list: no guess
      total += p.usd;
      nights++;
      if (nights > 120) return;
    }
    const rooms = Math.ceil(guests / GUESTS_PER_ROOM);
    const solo = guests === 1; // owner, 2026-12-22: a guest travelling alone gets 10% off
    const sum = Math.round(total * rooms * (solo ? 0.9 : 1));
    const fmt = new Intl.NumberFormat(lang);
    let text = (note.dataset.text || '')
      .replace('{total}', fmt.format(sum))
      .replace('{nights}', fmt.format(nights))
      .replace('{rooms}', fmt.format(rooms));
    if (solo) text += ' ' + (note.dataset.solo || '');
    if (guests > rooms * 2) text += ' ' + (note.dataset.third || '');
    note.textContent = text;
    note.hidden = false;
  };

  bookForm.addEventListener('change', (e) => {
    const name = (e.target as HTMLInputElement).name;
    if (name === 'arrival' || name === 'departure' || name === 'guests') update();
  });
  bookForm.addEventListener('input', (e) => {
    if ((e.target as HTMLInputElement).name === 'guests') update();
  });
  new MutationObserver(update).observe(document.getElementById('book-modal')!, { attributes: true, attributeFilter: ['class'] });
}
initEstimate();
