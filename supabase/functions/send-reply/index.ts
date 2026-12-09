// Sends a reception reply to a guest via Resend and records it in public.booking_messages.
// Called from /admin/ Guest Folio or Messages Inbox. Only signed-in reception staff may use it.
// Secrets: RESEND_API_KEY (set in Supabase -> Edge Functions -> Secrets).
import { createClient } from 'npm:@supabase/supabase-js@2';

const FROM = 'Aurora Hacienda Zanzibar <reception@aurorahaciendazanzibar.com>';
const REPLY_DOMAIN = 'reply.aurorahaciendazanzibar.com';
const SITE = 'https://aurorahaciendazanzibar.com';
const WHATSAPP = ['+20 111 275 0404', '+255 773 350 418', '+36 30 385 2459'];
const REGISTRATION = 'Aurora Hacienda · Z0000324302';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const esc = (s: unknown) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('Authorization');
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (!auth) return reply(401, { error: 'not_signed_in' });
  if (!resendKey) return reply(500, { error: 'mail_not_configured' });

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: isStaff } = await sb.rpc('is_staff');
  if (isStaff !== true) return reply(403, { error: 'not_staff' });

  let input: { booking_id?: string | null; to_email?: string; subject?: string; body?: string };
  try {
    input = await req.json();
  } catch {
    return reply(400, { error: 'bad_request' });
  }

  const bodyText = String(input.body ?? '').trim();
  if (bodyText.length < 1 || bodyText.length > 10000) return reply(400, { error: 'invalid_body' });

  let toEmail = String(input.to_email ?? '').trim();
  let subject = String(input.subject ?? '').trim();
  let replyTo = `reception@${REPLY_DOMAIN}`;
  let lang = 'en';
  let refCode = '';
  let lastMsgId: string | null = null;
  let bookingId: string | null = input.booking_id ? String(input.booking_id) : null;

  if (bookingId) {
    const { data: b, error: bErr } = await sb.from('bookings').select('*').eq('id', bookingId).single();
    if (bErr || !b) return reply(404, { error: 'booking_not_found' });
    toEmail = String(b.email ?? toEmail).trim();
    lang = b.language || 'en';
    const hex = String(b.id).replace(/-/g, '').slice(0, 8);
    refCode = 'AH-' + hex.toUpperCase();
    replyTo = `booking-${hex.toLowerCase()}@${REPLY_DOMAIN}`;

    const { data: prev } = await sb
      .from('booking_messages')
      .select('subject, message_id_header')
      .eq('booking_id', bookingId)
      .order('created_at', { ascending: false })
      .limit(10);

    if (prev?.length) {
      lastMsgId = prev.find((m) => m.message_id_header)?.message_id_header ?? null;
      if (!subject) {
        const lastSubj = prev.find((m) => m.subject)?.subject ?? '';
        subject = lastSubj
          ? (/^re:/i.test(lastSubj) ? lastSubj : `Re: ${lastSubj}`)
          : `Aurora Hacienda Zanzibar – ${refCode}`;
      }
    }
    if (!subject) subject = `Aurora Hacienda Zanzibar – ${refCode}`;
  } else {
    if (!subject) subject = 'Re: Aurora Hacienda Zanzibar';
    if (toEmail) {
      const { data: prev } = await sb
        .from('booking_messages')
        .select('subject, message_id_header')
        .ilike('from_email', `%${toEmail}%`)
        .order('created_at', { ascending: false })
        .limit(5);
      lastMsgId = prev?.find((m) => m.message_id_header)?.message_id_header ?? null;
      if (!input.subject && prev?.find((m) => m.subject)?.subject) {
        const s = prev.find((m) => m.subject)!.subject;
        subject = /^re:/i.test(s) ? s : `Re: ${s}`;
      }
    }
  }

  if (!EMAIL_RE.test(toEmail)) return reply(422, { error: 'invalid_recipient' });

  const align = lang === 'ar' ? 'right' : 'left';
  const dirAttr = lang === 'ar' ? ' dir="rtl"' : '';
  const bodyHtml = bodyText
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.65">${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');

  const html = `<!doctype html><html lang="${esc(lang)}"${dirAttr}><body style="margin:0;background:#f4f0ea;font-family:Georgia,'Times New Roman',serif;color:#1c1612">
<div style="max-width:560px;margin:0 auto;padding:28px 18px">
<div style="background:#14100d;color:#d4b075;text-align:center;padding:20px 10px;letter-spacing:.2em;text-transform:uppercase;font-size:15px">Aurora Hacienda Zanzibar</div>
<div style="background:#fff;padding:28px 26px;text-align:${align}">
${refCode ? `<p style="margin:0 0 16px;font-size:12px;letter-spacing:.14em;text-transform:uppercase;color:#8a6a2f">${esc(refCode)}</p>` : ''}
${bodyHtml}
<hr style="border:0;border-top:1px solid #eee;margin:22px 0 16px">
<p style="margin:0;font-size:13px;color:#7a6e63;line-height:1.6" dir="ltr">Aurora Hacienda Reception · WhatsApp: ${WHATSAPP.map(esc).join(' · ')}</p>
</div>
<p style="text-align:center;color:#9a8f84;font-size:12px;margin:16px 0 0">${esc(REGISTRATION)}<br><a href="${SITE}/" style="color:#9a8f84">aurorahaciendazanzibar.com</a></p>
</div></body></html>`;

  const headersObj: Record<string, string> = {};
  if (lastMsgId) {
    headersObj['In-Reply-To'] = lastMsgId;
    headersObj['References'] = lastMsgId;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${resendKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: FROM,
      to: [toEmail],
      reply_to: replyTo,
      subject,
      html,
      text: bodyText,
      ...(Object.keys(headersObj).length ? { headers: headersObj } : {}),
    }),
  });

  if (!res.ok) {
    console.error('resend_reply_failed', res.status, await res.text());
    return reply(502, { error: 'send_failed' });
  }

  const sent = (await res.json().catch(() => ({}))) as { id?: string };
  const nowIso = new Date().toISOString();

  const { data: msgRow, error: insErr } = await sb
    .from('booking_messages')
    .insert({
      booking_id: bookingId,
      direction: 'outbound',
      from_email: FROM,
      to_email: toEmail,
      subject,
      body_text: bodyText,
      resend_email_id: sent?.id ?? null,
      read_at: nowIso,
    })
    .select()
    .single();

  if (insErr) {
    console.error('booking_messages_insert_failed', insErr);
    return reply(500, { error: 'db_insert_failed' });
  }

  if (bookingId) {
    await sb
      .from('booking_messages')
      .update({ read_at: nowIso })
      .eq('booking_id', bookingId)
      .eq('direction', 'inbound')
      .is('read_at', null);
  }

  return reply(200, { ok: true, message: msgRow });
});
