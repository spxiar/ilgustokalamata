import { EmailMessage } from 'cloudflare:email';

interface SendEmailBinding {
  send(message: unknown): Promise<void>;
}

interface AssetsBinding {
  fetch(request: Request): Promise<Response>;
}

export interface Env {
  ASSETS: AssetsBinding;
  SEND_EMAIL?: SendEmailBinding;
  CONTACT_FROM_EMAIL?: string;
  CONTACT_TO_EMAIL?: string;
  ALLOWED_ORIGIN?: string;
}

interface ContactPayload {
  name?: unknown;
  email?: unknown;
  phone?: unknown;
  message?: unknown;
  website?: unknown;
}

const MAX_BODY_BYTES = 8192;
const EMAIL_PATTERN = /^[^\s@<>(),;:\\"[\]]+@[^\s@<>(),;:\\"[\]]+\.[^\s@<>(),;:\\"[\]]{2,}$/;

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=UTF-8',
      'Cache-Control': 'no-store',
    },
  });
}

function sanitizeHeaderValue(value: string, maxLength = 200): string {
  return value
    .replace(/[\r\n\x00-\x1F\x7F]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

function sanitizeBodyText(value: string, maxLength = 3000): string {
  return value
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
    .trim()
    .slice(0, maxLength);
}

function encodeRfc2047Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

async function handleContactPost(request: Request, env: Env): Promise<Response> {
  // Optional same-origin check when ALLOWED_ORIGIN is configured
  const allowedOrigin = env.ALLOWED_ORIGIN?.trim();
  if (allowedOrigin) {
    const requestOrigin = request.headers.get('Origin');
    if (requestOrigin && requestOrigin !== allowedOrigin) {
      return jsonResponse({ ok: false, error: 'Origin not allowed.' }, 403);
    }
  }

  const contentType = request.headers.get('Content-Type') || '';
  if (!contentType.toLowerCase().includes('application/json')) {
    return jsonResponse({ ok: false, error: 'Content-Type must be application/json.' }, 415);
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return jsonResponse({ ok: false, error: 'Request payload is too large.' }, 413);
  }

  let payload: ContactPayload;
  try {
    payload = JSON.parse(rawBody) as ContactPayload;
  } catch {
    return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
  }

  // Honeypot spam filter: silently acknowledge bot submissions without sending email
  if (typeof payload.website === 'string' && payload.website.trim().length > 0) {
    return jsonResponse({ ok: true });
  }

  const name = typeof payload.name === 'string' ? sanitizeHeaderValue(payload.name, 120) : '';
  const email = typeof payload.email === 'string' ? sanitizeHeaderValue(payload.email, 254) : '';
  const phone = typeof payload.phone === 'string' ? sanitizeHeaderValue(payload.phone, 40) : '';
  const message =
    typeof payload.message === 'string' ? sanitizeBodyText(payload.message, 3000) : '';

  if (!name) {
    return jsonResponse({ ok: false, error: 'Παρακαλούμε συμπληρώστε το όνομά σας.' }, 400);
  }
  if (!EMAIL_PATTERN.test(email)) {
    return jsonResponse({ ok: false, error: 'Παρακαλούμε συμπληρώστε ένα έγκυρο email.' }, 400);
  }
  if (!phone) {
    return jsonResponse({ ok: false, error: 'Παρακαλούμε συμπληρώστε το τηλέφωνό σας.' }, 400);
  }
  if (message.length < 3) {
    return jsonResponse({ ok: false, error: 'Παρακαλούμε γράψτε το μήνυμά σας.' }, 400);
  }

  if (!env.SEND_EMAIL) {
    return jsonResponse(
      {
        ok: false,
        error: 'Η αποστολή email δεν έχει ρυθμιστεί ακόμα. Καλέστε μας στο 6944574302.',
      },
      503,
    );
  }

  const sender = sanitizeHeaderValue(
    env.CONTACT_FROM_EMAIL || 'website@ilgustokalamata.gr',
    254,
  );
  const recipient = sanitizeHeaderValue(env.CONTACT_TO_EMAIL || '', 254);

  if (!EMAIL_PATTERN.test(sender) || !EMAIL_PATTERN.test(recipient)) {
    return jsonResponse(
      {
        ok: false,
        error: 'Η διεύθυνση παραλήπτη δεν έχει ρυθμιστεί σωστά.',
      },
      503,
    );
  }

  const subjectText = `[ilgustokalamata.gr] Νέο μήνυμα από ${name}`;
  const messageId = `<${crypto.randomUUID()}@ilgustokalamata.gr>`;

  const lines = [
    `Νέο μήνυμα από τη φόρμα επικοινωνίας του ilgustokalamata.gr`,
    `--------------------------------------------------`,
    `Όνομα:     ${name}`,
    `Email:     ${email}`,
    `Τηλέφωνο:  ${phone}`,
    ``,
    `Μήνυμα:`,
    message,
  ];

  const rawMime = [
    `From: Il Gusto Website <${sender}>`,
    `To: ${recipient}`,
    `Reply-To: ${email}`,
    `Subject: ${encodeRfc2047Utf8(subjectText)}`,
    `Date: ${new Date().toUTCString()}`,
    `Message-ID: ${messageId}`,
    `MIME-Version: 1.0`,
    `Content-Type: text/plain; charset=UTF-8`,
    `Content-Transfer-Encoding: 8bit`,
    ``,
    lines.join('\r\n'),
  ].join('\r\n');

  try {
    const emailMessage = new EmailMessage(sender, recipient, rawMime);
    await env.SEND_EMAIL.send(emailMessage);
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse(
      {
        ok: false,
        error: 'Δεν ήταν δυνατή η αποστολή αυτή τη στιγμή. Καλέστε μας στο 6944574302.',
      },
      502,
    );
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/api/contact') {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204 });
      }
      if (request.method === 'POST') {
        return handleContactPost(request, env);
      }
      return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
    }

    return env.ASSETS.fetch(request);
  },
};
