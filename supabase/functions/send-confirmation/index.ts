// Sends the booking confirmation e-mail to the guest (Resend), in the guest's language.
// Called by the reception admin right after "Confirm". Only signed-in reception staff may use it.
// Secrets: RESEND_API_KEY (set in Supabase -> Edge Functions -> Secrets; never in the website or the repo).
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by Supabase automatically.
import { createClient } from 'npm:@supabase/supabase-js@2';
import qrcode from 'npm:qrcode-generator@1.4.4';
import { PDFDocument, rgb, StandardFonts } from 'npm:pdf-lib@1.17.1';
import fontkit from 'npm:@pdf-lib/fontkit@1.1.1';

const FROM = 'Aurora Hacienda Zanzibar <reception@aurorahaciendazanzibar.com>';
const REPLY_TO = 'reception@aurorahaciendazanzibar.com';
const REPLY_DOMAIN = 'reply.aurorahaciendazanzibar.com';
const SITE = 'https://aurorahaciendazanzibar.com';
const WHATSAPP = ['+20 111 275 0404', '+255 773 350 418', '+36 30 385 2459']; // same numbers as src/i18n/site.ts
const REGISTRATION = 'Aurora Hacienda · Z0000324302';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

type Copy = {
  dir?: 'rtl';
  subject: string;
  hello: (n: string) => string;
  intro: string;
  arrival: string; departure: string; room: string; guests: string; transfer: string;
  transferYes: (flight: string) => string;
  transferNoFlight: string;
  persons: (n: number) => string;
  travel: string; travelLink: string;
  questions: string;
  bye: string;
  codeLabel: string;
  checkin: string;
  pdfNote: string;
};

// New sentences in Arabic and Russian should be read by a native speaker before going live.
const COPY: Record<string, Copy> = {
  en: {
    subject: 'Your booking is confirmed – Aurora Hacienda Zanzibar',
    hello: (n) => `Dear ${n},`,
    intro: 'We are delighted to confirm your stay at Aurora Hacienda Zanzibar in Nungwi.',
    arrival: 'Arrival', departure: 'Departure', room: 'Room', guests: 'Guests', transfer: 'Airport transfer',
    transferYes: (f) => `Requested${f ? ' – flight ' + f : ''}`,
    transferNoFlight: 'Requested – please reply with your flight number and arrival time.',
    persons: (n) => (n === 1 ? '1 guest' : `${n} guests`),
    travel: 'Before you travel, you will find the visa and travel insurance information here:', travelLink: 'Travel information',
    questions: 'Questions? Simply reply to this e-mail or write to us on WhatsApp:',
    bye: 'We look forward to welcoming you.',
    codeLabel: 'Booking code',
    checkin: 'Please show this code (or the QR code) together with your passport at check-in.',
    pdfNote: 'Your booking confirmation is attached as a PDF. You can print it or keep it on your phone.',
  },
  hu: {
    subject: 'Foglalásod megerősítettük – Aurora Hacienda Zanzibar',
    hello: (n) => `Kedves ${n}!`,
    intro: 'Örömmel megerősítjük foglalásodat az Aurora Hacienda Zanzibarban, Nungwiban.',
    arrival: 'Érkezés', departure: 'Távozás', room: 'Szoba', guests: 'Vendégek', transfer: 'Reptéri transzfer',
    transferYes: (f) => `Kérve${f ? ' – járat: ' + f : ''}`,
    transferNoFlight: 'Kérve – kérjük, válaszolj a járatszámmal és az érkezési idővel.',
    persons: (n) => `${n} fő`,
    travel: 'Utazás előtt a vízum- és utazásibiztosítás-információkat itt találod:', travelLink: 'Utazási információk',
    questions: 'Kérdésed van? Válaszolj erre a levélre, vagy írj nekünk WhatsAppon:',
    bye: 'Szeretettel várunk.',
    codeLabel: 'Foglalási kód',
    checkin: 'Bejelentkezéskor kérjük, mutasd meg ezt a kódot (vagy a QR-kódot) az útleveleddel együtt.',
    pdfNote: 'A foglalásod visszaigazolása PDF-ben csatolva van. Kinyomtathatod, vagy elmentheted a telefonodra.',
  },
  de: {
    subject: 'Deine Buchung ist bestätigt – Aurora Hacienda Zanzibar',
    hello: (n) => `Liebe/r ${n},`,
    intro: 'wir freuen uns, deinen Aufenthalt in der Aurora Hacienda Zanzibar in Nungwi zu bestätigen.',
    arrival: 'Anreise', departure: 'Abreise', room: 'Zimmer', guests: 'Gäste', transfer: 'Flughafentransfer',
    transferYes: (f) => `Angefragt${f ? ' – Flug ' + f : ''}`,
    transferNoFlight: 'Angefragt – bitte antworte mit Flugnummer und Ankunftszeit.',
    persons: (n) => (n === 1 ? '1 Gast' : `${n} Gäste`),
    travel: 'Vor der Reise findest du hier die Informationen zu Visum und Reiseversicherung:', travelLink: 'Reiseinformationen',
    questions: 'Fragen? Antworte einfach auf diese E-Mail oder schreib uns per WhatsApp:',
    bye: 'Wir freuen uns auf dich.',
    codeLabel: 'Buchungscode',
    checkin: 'Bitte zeige beim Check-in diesen Code (oder den QR-Code) zusammen mit deinem Reisepass vor.',
    pdfNote: 'Deine Buchungsbestätigung hängt als PDF an. Du kannst sie ausdrucken oder auf dem Handy speichern.',
  },
  fr: {
    subject: 'Votre réservation est confirmée – Aurora Hacienda Zanzibar',
    hello: (n) => `Chère/Cher ${n},`,
    intro: 'Nous avons le plaisir de confirmer votre séjour à l’Aurora Hacienda Zanzibar, à Nungwi.',
    arrival: 'Arrivée', departure: 'Départ', room: 'Chambre', guests: 'Voyageurs', transfer: 'Transfert aéroport',
    transferYes: (f) => `Demandé${f ? ' – vol ' + f : ''}`,
    transferNoFlight: 'Demandé – merci de répondre avec votre numéro de vol et votre heure d’arrivée.',
    persons: (n) => (n === 1 ? '1 personne' : `${n} personnes`),
    travel: 'Avant votre voyage, vous trouverez ici les informations sur le visa et l’assurance voyage :', travelLink: 'Informations de voyage',
    questions: 'Une question ? Répondez simplement à cet e-mail ou écrivez-nous sur WhatsApp :',
    bye: 'Nous nous réjouissons de vous accueillir.',
    codeLabel: 'Code de réservation',
    checkin: 'Lors de l’enregistrement, merci de présenter ce code (ou le QR code) avec votre passeport.',
    pdfNote: 'Votre confirmation de réservation est jointe en PDF. Vous pouvez l’imprimer ou la conserver sur votre téléphone.',
  },
  it: {
    subject: 'La tua prenotazione è confermata – Aurora Hacienda Zanzibar',
    hello: (n) => `Gentile ${n},`,
    intro: 'siamo lieti di confermare il tuo soggiorno all’Aurora Hacienda Zanzibar, a Nungwi.',
    arrival: 'Arrivo', departure: 'Partenza', room: 'Camera', guests: 'Ospiti', transfer: 'Transfer aeroportuale',
    transferYes: (f) => `Richiesto${f ? ' – volo ' + f : ''}`,
    transferNoFlight: 'Richiesto – rispondi con il numero del volo e l’orario di arrivo.',
    persons: (n) => (n === 1 ? '1 ospite' : `${n} ospiti`),
    travel: 'Prima del viaggio trovi qui le informazioni su visto e assicurazione di viaggio:', travelLink: 'Informazioni di viaggio',
    questions: 'Domande? Rispondi a questa e-mail o scrivici su WhatsApp:',
    bye: 'Non vediamo l’ora di accoglierti.',
    codeLabel: 'Codice di prenotazione',
    checkin: 'Al check-in mostra questo codice (o il codice QR) insieme al passaporto.',
    pdfNote: 'La conferma della prenotazione è allegata in PDF. Puoi stamparla o tenerla sul telefono.',
  },
  es: {
    subject: 'Tu reserva está confirmada – Aurora Hacienda Zanzibar',
    hello: (n) => `Estimado/a ${n}:`,
    intro: 'Nos complace confirmar tu estancia en Aurora Hacienda Zanzibar, en Nungwi.',
    arrival: 'Llegada', departure: 'Salida', room: 'Habitación', guests: 'Huéspedes', transfer: 'Traslado al aeropuerto',
    transferYes: (f) => `Solicitado${f ? ' – vuelo ' + f : ''}`,
    transferNoFlight: 'Solicitado – responde con el número de vuelo y la hora de llegada.',
    persons: (n) => (n === 1 ? '1 huésped' : `${n} huéspedes`),
    travel: 'Antes de viajar, aquí encontrarás la información sobre el visado y el seguro de viaje:', travelLink: 'Información de viaje',
    questions: '¿Preguntas? Responde a este correo o escríbenos por WhatsApp:',
    bye: 'Estamos deseando recibirte.',
    codeLabel: 'Código de reserva',
    checkin: 'En el check-in, muestra este código (o el código QR) junto con tu pasaporte.',
    pdfNote: 'Adjuntamos la confirmación de tu reserva en PDF. Puedes imprimirla o guardarla en el móvil.',
  },
  ru: {
    subject: 'Ваше бронирование подтверждено – Aurora Hacienda Zanzibar',
    hello: (n) => `Здравствуйте, ${n}!`,
    intro: 'Мы рады подтвердить ваше проживание в Aurora Hacienda Zanzibar в Нунгви.',
    arrival: 'Заезд', departure: 'Выезд', room: 'Номер', guests: 'Гости', transfer: 'Трансфер из аэропорта',
    transferYes: (f) => `Запрошен${f ? ' – рейс ' + f : ''}`,
    transferNoFlight: 'Запрошен – пожалуйста, ответьте, указав номер рейса и время прилёта.',
    persons: (n) => `${n} гост.`,
    travel: 'Перед поездкой информацию о визе и туристической страховке вы найдёте здесь:', travelLink: 'Информация для путешественников',
    questions: 'Есть вопросы? Просто ответьте на это письмо или напишите нам в WhatsApp:',
    bye: 'Будем рады видеть вас.',
    codeLabel: 'Код бронирования',
    checkin: 'При заезде, пожалуйста, предъявите этот код (или QR-код) вместе с паспортом.',
    pdfNote: 'Подтверждение бронирования во вложении (PDF). Вы можете распечатать его или сохранить в телефоне.',
  },
  ar: {
    dir: 'rtl',
    subject: 'تم تأكيد حجزكم – أورورا هاسيندا زنجبار',
    hello: (n) => `عزيزنا ${n}،`,
    intro: 'يسعدنا تأكيد إقامتكم في أورورا هاسيندا زنجبار في نونغوي.',
    arrival: 'الوصول', departure: 'المغادرة', room: 'الغرفة', guests: 'الضيوف', transfer: 'الانتقال من المطار',
    transferYes: (f) => `مطلوب${f ? ' – الرحلة ' + f : ''}`,
    transferNoFlight: 'مطلوب – يرجى الرد برقم الرحلة وموعد الوصول.',
    persons: (n) => `${n} ضيوف`,
    travel: 'قبل السفر، تجدون هنا معلومات التأشيرة والتأمين على السفر:', travelLink: 'معلومات السفر',
    questions: 'لديكم أسئلة؟ ردّوا على هذه الرسالة أو راسلونا عبر واتساب:',
    bye: 'نتطلع لاستقبالكم.',
    codeLabel: 'رمز الحجز',
    checkin: 'عند تسجيل الوصول، يرجى إبراز هذا الرمز (أو رمز QR) مع جواز السفر.',
    pdfNote: 'تجدون تأكيد الحجز مرفقًا بصيغة PDF. يمكنكم طباعته أو حفظه على هاتفكم.',
  },
};

const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const fmtDate = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

// <pdf>
// The PDF is always in English: it is the international "hotel booking confirmation" the guest can print,
// show at check-in, and use for visa or immigration questions. The e-mail text itself is in the guest's language.
const FONT_BASE = 'https://cdn.jsdelivr.net/gh/notofonts/notofonts.github.io/fonts/NotoSans/hinted/ttf/';
let fontCache: { regular: Uint8Array; bold: Uint8Array } | null = null;
async function loadFonts() {
  if (fontCache) return fontCache;
  try {
    const [r, b] = await Promise.all(['NotoSans-Regular.ttf', 'NotoSans-Bold.ttf'].map(async (f) => {
      const res = await fetch(FONT_BASE + f);
      if (!res.ok) throw new Error('font ' + res.status);
      return new Uint8Array(await res.arrayBuffer());
    }));
    fontCache = { regular: r, bold: b };
  } catch (e) {
    console.error('pdf_font_failed', String(e)); // falls back to the built-in font (accents may be dropped)
  }
  return fontCache;
}

type PdfData = {
  code: string; name: string; arrival: string; departure: string; nights: number; room: string; guests: number;
  transfer: boolean; flight: string; qr: { getModuleCount(): number; isDark(r: number, c: number): boolean };
  whatsapp: string[]; email: string; site: string; registration: string;
};

async function buildPdf(d: PdfData): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Booking confirmation ${d.code}`);
  pdf.setAuthor('Aurora Hacienda Zanzibar');
  const fonts = await loadFonts();
  let reg, bold;
  if (fonts) {
    pdf.registerFontkit(fontkit);
    reg = await pdf.embedFont(fonts.regular, { subset: true });
    bold = await pdf.embedFont(fonts.bold, { subset: true });
  } else {
    reg = await pdf.embedFont(StandardFonts.Helvetica);
    bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  }
  const known = new Set<number>(reg.getCharacterSet());
  const clean = (s: string) => { const o = [...String(s)].filter((ch) => known.has(ch.codePointAt(0)!)).join('').trim(); return o || '-'; };

  const W = 595.28, H = 841.89, M = 50;
  const dark = rgb(0.078, 0.063, 0.051), gold = rgb(0.831, 0.69, 0.459), grey = rgb(0.43, 0.39, 0.35), ink = rgb(0.11, 0.09, 0.07), line = rgb(0.9, 0.88, 0.84);
  const page = pdf.addPage([W, H]);
  const centered = (t: string, y: number, size: number, f = reg, color = ink) => page.drawText(t, { x: (W - f.widthOfTextAtSize(t, size)) / 2, y, size, font: f, color });
  const wrap = (t: string, f: typeof reg, size: number, maxW: number) => {
    const lines: string[] = []; let cur = '';
    for (const w of t.split(' ')) { const next = cur ? cur + ' ' + w : w; if (f.widthOfTextAtSize(next, size) > maxW && cur) { lines.push(cur); cur = w; } else cur = next; }
    if (cur) lines.push(cur);
    return lines;
  };
  const fmt = (iso: string) => new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

  // header
  page.drawRectangle({ x: 0, y: H - 112, width: W, height: 112, color: dark });
  page.drawRectangle({ x: 0, y: H - 115, width: W, height: 3, color: gold });
  centered('AURORA HACIENDA ZANZIBAR', H - 58, 19, bold, gold);
  centered('Nungwi  ·  Zanzibar  ·  Tanzania', H - 80, 10, reg, rgb(0.85, 0.8, 0.7));

  // title
  page.drawText('Booking confirmation', { x: M, y: H - 175, size: 27, font: bold, color: ink });

  // code + QR
  const qrSize = 132, qx = W - M - qrSize, qy = H - 335;
  page.drawText('BOOKING CODE', { x: M, y: H - 218, size: 9, font: bold, color: grey });
  page.drawText(d.code, { x: M, y: H - 252, size: 31, font: bold, color: ink });
  let y = H - 278;
  for (const l of wrap('Please present this document, printed or on your phone, together with your passport at check-in.', reg, 11.5, qx - M - 24)) {
    page.drawText(l, { x: M, y, size: 11.5, font: reg, color: ink }); y -= 16;
  }
  page.drawRectangle({ x: qx - 8, y: qy - 8, width: qrSize + 16, height: qrSize + 16, borderColor: gold, borderWidth: 1.2, color: rgb(1, 1, 1) });
  const n = d.qr.getModuleCount(), cell = qrSize / (n + 2);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    if (d.qr.isDark(r, c)) page.drawRectangle({ x: qx + (c + 1) * cell, y: qy + qrSize - (r + 2) * cell, width: cell + 0.2, height: cell + 0.2, color: ink });
  }

  // details
  const rows: [string, string][] = [
    ['Guest', clean(d.name)],
    ['Arrival', fmt(d.arrival)],
    ['Departure', fmt(d.departure)],
    ['Length of stay', d.nights === 1 ? '1 night' : `${d.nights} nights`],
    ...(d.room ? [['Room', clean(d.room)] as [string, string]] : []),
    ['Guests', d.guests === 1 ? '1 guest' : `${d.guests} guests`],
    ...(d.transfer ? [['Airport transfer', d.flight ? `Requested - flight ${clean(d.flight)}` : 'Requested - flight number to be confirmed'] as [string, string]] : []),
  ];
  let ry = qy - 50;
  page.drawLine({ start: { x: M, y: ry + 22 }, end: { x: W - M, y: ry + 22 }, thickness: 0.8, color: line });
  for (const [k, v] of rows) {
    page.drawText(k, { x: M, y: ry, size: 10.5, font: reg, color: grey });
    page.drawText(v, { x: M + 150, y: ry, size: 13, font: bold, color: ink });
    page.drawLine({ start: { x: M, y: ry - 12 }, end: { x: W - M, y: ry - 12 }, thickness: 0.8, color: line });
    ry -= 34;
  }

  // contact
  ry -= 8;
  page.drawText('CONTACT', { x: M, y: ry, size: 9, font: bold, color: grey }); ry -= 20;
  for (const l of [`E-mail: ${d.email}`, `WhatsApp: ${d.whatsapp.join('   ')}`, `Web: ${d.site.replace('https://', '')}`]) {
    page.drawText(l, { x: M, y: ry, size: 11, font: reg, color: ink }); ry -= 17;
  }

  // footer
  page.drawLine({ start: { x: M, y: 70 }, end: { x: W - M, y: 70 }, thickness: 0.8, color: gold });
  centered(d.registration, 52, 8.5, reg, grey);
  centered(`Issued on ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Dar_es_Salaam' }).format(new Date())}`, 39, 8.5, reg, grey);
  return await pdf.save();
}

function toBase64(bytes: Uint8Array) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
// </pdf>

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('Authorization');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!auth) return reply(401, { error: 'not_signed_in' });
  if (!resendKey) return reply(500, { error: 'mail_not_configured' });

  // act as the signed-in user, so the database rules (RLS) decide what may be read and changed
  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: isStaff } = await sb.rpc('is_staff');
  if (isStaff !== true) return reply(403, { error: 'not_staff' });

  let input: { booking_id?: string; force?: boolean };
  try { input = await req.json(); } catch { return reply(400, { error: 'bad_request' }); }
  if (!input.booking_id) return reply(400, { error: 'bad_request' });

  const { data: b, error } = await sb.from('bookings').select('*').eq('id', input.booking_id).single();
  if (error || !b) return reply(404, { error: 'booking_not_found' });
  if (b.status !== 'confirmed') return reply(409, { error: 'not_confirmed' });
  if (!b.email) return reply(422, { error: 'no_email' });
  if (b.confirmation_sent_at && !input.force) return reply(200, { ok: true, skipped: 'already_sent', to: b.email });

  let roomName = '';
  if (b.room_id) {
    const { data: r } = await sb.from('rooms').select('name').eq('id', b.room_id).single();
    roomName = r?.name ?? '';
  }

  const lang = COPY[b.language] ? b.language : 'en';
  const c = COPY[lang];
  const rows: [string, string][] = [
    [c.arrival, fmtDate(b.arrival, lang)],
    [c.departure, fmtDate(b.departure, lang)],
    ...(roomName ? [[c.room, roomName] as [string, string]] : []),
    [c.guests, c.persons(b.guests)],
    ...(b.transfer ? [[c.transfer, b.flight ? c.transferYes(b.flight) : c.transferNoFlight] as [string, string]] : []),
  ];
  const codeHex = String(b.id).replace(/-/g, '').slice(0, 8);
  const code = 'AH-' + codeHex.toUpperCase(); // same code the reception admin shows and searches
  const replyTo = `booking-${codeHex.toLowerCase()}@${REPLY_DOMAIN}`;
  const qr = qrcode(0, 'M');
  qr.addData(code);
  qr.make();
  const qrBase64 = qr.createDataURL(8, 3).split(',')[1];
  const travelUrl = `${SITE}/${lang}/travel-info/`;
  const align = c.dir ? 'right' : 'left';

  const html = `<!doctype html><html lang="${lang}"${c.dir ? ' dir="rtl"' : ''}><body style="margin:0;background:#f4f0ea;font-family:Georgia,'Times New Roman',serif;color:#1c1612">
<div style="max-width:560px;margin:0 auto;padding:28px 18px">
<div style="background:#14100d;color:#d4b075;text-align:center;padding:22px 10px;letter-spacing:.2em;text-transform:uppercase;font-size:15px">Aurora Hacienda Zanzibar</div>
<div style="background:#fff;padding:28px 26px;text-align:${align}">
<p style="margin:0 0 14px;font-size:17px">${esc(c.hello(b.guest_name))}</p>
<p style="margin:0 0 20px;line-height:1.6">${esc(c.intro)}</p>
<div style="text-align:center;border:1px solid #d4b075;padding:18px 10px;margin:0 0 22px;background:#fbf7ef">
<div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#7a6e63">${esc(c.codeLabel)}</div>
<div style="font-size:28px;letter-spacing:.12em;font-weight:bold;margin:6px 0 12px;font-family:'Courier New',monospace" dir="ltr">${esc(code)}</div>
<img src="cid:bookingqr" width="150" height="150" alt="${esc(code)}" style="display:block;margin:0 auto 12px">
<div style="font-size:14px;line-height:1.5;color:#3a3028">${esc(c.checkin)}</div>
<div style="font-size:14px;line-height:1.5;color:#3a3028;margin-top:8px">${esc(c.pdfNote)}</div>
</div>
<table role="presentation" style="width:100%;border-collapse:collapse;margin:0 0 22px">
${rows.map(([k, v]) => `<tr><td style="padding:9px 0;border-bottom:1px solid #eee;color:#7a6e63;width:38%">${esc(k)}</td><td style="padding:9px 0;border-bottom:1px solid #eee;font-weight:bold">${esc(v)}</td></tr>`).join('')}
</table>
<p style="margin:0 0 6px;line-height:1.6">${esc(c.travel)}</p>
<p style="margin:0 0 20px"><a href="${travelUrl}" style="color:#8a6a2f">${esc(c.travelLink)}</a></p>
<p style="margin:0 0 6px;line-height:1.6">${esc(c.questions)}</p>
<p style="margin:0 0 22px;line-height:1.7" dir="ltr">${WHATSAPP.map(esc).join('<br>')}</p>
<p style="margin:0">${esc(c.bye)}</p>
</div>
<p style="text-align:center;color:#9a8f84;font-size:12px;margin:16px 0 0">${esc(REGISTRATION)}<br><a href="${SITE}/${lang}/" style="color:#9a8f84">aurorahaciendazanzibar.com</a></p>
</div></body></html>`;
  const text = [c.hello(b.guest_name), '', c.intro, '', `${c.codeLabel}: ${code}`, c.checkin, c.pdfNote, '', ...rows.map(([k, v]) => `${k}: ${v}`), '', c.travel, travelUrl, '', c.questions, ...WHATSAPP, '', c.bye, '', 'Aurora Hacienda Zanzibar'].join('\n');

  const nights = Math.round((Date.parse(b.departure) - Date.parse(b.arrival)) / 86400000);
  const pdfBytes = await buildPdf({
    code, name: b.guest_name, arrival: b.arrival, departure: b.departure, nights, room: roomName, guests: b.guests,
    transfer: !!b.transfer, flight: b.flight ?? '', qr, whatsapp: WHATSAPP, email: REPLY_TO, site: SITE, registration: `${REGISTRATION} · TIN 100-638-212 · ZTN 225644729`,
  });

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': `booking-confirmation-${b.id}${input.force ? '-' + Date.now() : ''}` },
    body: JSON.stringify({ from: FROM, to: [b.email], reply_to: replyTo, subject: c.subject, html, text,
      attachments: [
        { filename: `Aurora-Hacienda-booking-${code}.pdf`, content: toBase64(pdfBytes) },
        { filename: `${code}.gif`, content: qrBase64, content_id: 'bookingqr' },
      ] }),
  });
  if (!res.ok) {
    console.error('resend_failed', res.status, await res.text());
    return reply(502, { error: 'send_failed' });
  }
  const sent = (await res.json().catch(() => ({}))) as { id?: string };

  const nowIso = new Date().toISOString();
  await sb.from('bookings').update({ confirmation_sent_at: nowIso }).eq('id', b.id);
  try {
    await sb.from('booking_messages').insert({
      booking_id: b.id,
      direction: 'outbound',
      from_email: FROM,
      to_email: b.email,
      subject: c.subject,
      body_text: text,
      resend_email_id: sent?.id ?? null,
      read_at: nowIso,
    });
  } catch (logErr) {
    console.error('booking_messages_insert_failed', logErr);
  }
  return reply(200, { ok: true, to: b.email });
});
