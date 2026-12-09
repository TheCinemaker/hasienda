// Receives inbound Resend webhook events (email.received), verifies Svix signature,
// fetches the email content via Resend Receiving API, matches it to a booking, and stores
// it in public.booking_messages for live /admin/ reception inbox display.
// IMPORTANT: deploy with verify_jwt = FALSE (Resend webhooks authenticate via Svix HMAC).
// Secrets: RESEND_WEBHOOK_SECRET, RESEND_INBOUND_API_KEY (or RESEND_API_KEY).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically by Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

const JSON_HDR = { 'Content-Type': 'application/json' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: JSON_HDR });

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function verifySvix(req: Request, rawBody: string, secret: string): Promise<boolean> {
  const id = req.headers.get('svix-id');
  const ts = req.headers.get('svix-timestamp');
  const sigHeader = req.headers.get('svix-signature');
  if (!id || !ts || !sigHeader) return false;

  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum) || Math.abs(Math.floor(Date.now() / 1000) - tsNum) > 300) return false;

  const cleanSecret = secret.startsWith('whsec_') ? secret.slice(6) : secret;
  const keyBytes = b64ToBytes(cleanSecret);
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const signedPayload = new TextEncoder().encode(`${id}.${ts}.${rawBody}`);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, signedPayload));
  const expected = bytesToB64(mac);

  return sigHeader.split(/\s+/).some((part) => {
    const [ver, val] = part.split(',');
    return ver === 'v1' && !!val && timingSafeEqualStr(val, expected);
  });
}

function extractEmailAddress(raw: string): string {
  const m = /<([^>]+)>/.exec(raw);
  return (m ? m[1] : raw).trim().toLowerCase();
}

function htmlToPlain(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return reply(405, { error: 'method_not_allowed' });

  const webhookSecret = Deno.env.get('RESEND_WEBHOOK_SECRET');
  const resendKey = Deno.env.get('RESEND_INBOUND_API_KEY') || Deno.env.get('RESEND_API_KEY');
  if (!webhookSecret || !resendKey) {
    console.error('missing_secrets', { hasWh: !!webhookSecret, hasKey: !!resendKey });
    return reply(500, { error: 'webhook_not_configured' });
  }

  const rawBody = await req.text();
  const valid = await verifySvix(req, rawBody, webhookSecret).catch(() => false);
  if (!valid) return reply(401, { error: 'invalid_signature' });

  let event: {
    type?: string;
    data?: {
      email_id?: string;
      from?: string;
      to?: string[];
      subject?: string;
      message_id?: string;
    };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return reply(400, { error: 'bad_json' });
  }

  if (event.type !== 'email.received') return reply(200, { ok: true, ignored: event.type ?? 'unknown' });
  const emailId = event.data?.email_id;
  if (!emailId) return reply(400, { error: 'missing_email_id' });

  // Fetch full inbound email body from Resend Receiving API
  const emailRes = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
    headers: { Authorization: `Bearer ${resendKey}` },
  });
  if (!emailRes.ok) {
    console.error('resend_receiving_fetch_failed', emailRes.status, await emailRes.text());
    return reply(502, { error: 'resend_fetch_failed' });
  }
  const emailData = (await emailRes.json()) as {
    id?: string;
    from?: string;
    to?: string[];
    subject?: string;
    text?: string | null;
    html?: string | null;
    message_id?: string | null;
    headers?: Record<string, string> | null;
  };

  const fromRaw = String(emailData.from || event.data?.from || '').trim();
  const toList = Array.isArray(emailData.to)
    ? emailData.to
    : Array.isArray(event.data?.to)
      ? event.data!.to
      : [];
  const toJoined = toList.join(', ');
  const subject = String(emailData.subject ?? event.data?.subject ?? '').trim();
  const rawText = emailData.text
    ? String(emailData.text).replace(/\r\n/g, '\n').trim()
    : emailData.html
      ? htmlToPlain(String(emailData.html))
      : '';
  const bodyText = rawText.slice(0, 20000);
  const msgIdHdr =
    emailData.message_id ||
    event.data?.message_id ||
    emailData.headers?.['message-id'] ||
    emailData.headers?.['Message-ID'] ||
    null;

  const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Match to booking by reply-to code (booking-<8hex>@reply...) first, then fallback by sender email
  let bookingId: string | null = null;
  for (const addr of toList) {
    const m = /booking-([0-9a-f]{8})@/i.exec(String(addr));
    if (m) {
      const hex = m[1].toLowerCase();
      const { data: match } = await sb
        .from('bookings')
        .select('id')
        .gte('id', `${hex}-0000-0000-0000-000000000000`)
        .lte('id', `${hex}-ffff-ffff-ffff-ffffffffffff`)
        .limit(1);
      if (match?.[0]?.id) {
        bookingId = match[0].id;
        break;
      }
    }
  }

  if (!bookingId) {
    const bareFrom = extractEmailAddress(fromRaw);
    if (bareFrom) {
      const { data: match } = await sb
        .from('bookings')
        .select('id')
        .ilike('email', bareFrom)
        .order('created_at', { ascending: false })
        .limit(1);
      if (match?.[0]?.id) bookingId = match[0].id;
    }
  }

  const { error: upsertErr } = await sb.from('booking_messages').upsert(
    {
      booking_id: bookingId,
      direction: 'inbound',
      from_email: fromRaw || 'unknown',
      to_email: toJoined,
      subject,
      body_text: bodyText,
      resend_email_id: emailId,
      message_id_header: msgIdHdr,
      read_at: null,
    },
    { onConflict: 'resend_email_id', ignoreDuplicates: true },
  );

  if (upsertErr) {
    console.error('booking_messages_upsert_failed', upsertErr);
    return reply(500, { error: 'db_error' });
  }

  return reply(200, { ok: true, booking_id: bookingId, resend_email_id: emailId });
});
