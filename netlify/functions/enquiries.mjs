/* Enquiry mailbox between this public site and the private workspace (my-website-monitor).

   POST   /api/enquiries   public    a visitor submits the project brief
   GET    /api/enquiries   private   the workspace collects waiting enquiries
   DELETE /api/enquiries   private   the workspace confirms { ids } it has saved; they are erased here

   The workspace always calls out to this endpoint, so it never has to be reachable from the
   internet. Private calls need "Authorization: Bearer <WORKSPACE_SYNC_TOKEN>". */
import { createHash, timingSafeEqual } from 'node:crypto';
import { getStore } from '@netlify/blobs';

export const config = {
  path: '/api/enquiries',
  // Per visitor. The workspace makes only a couple of calls every few minutes.
  rateLimit: { windowSize: 60, windowLimit: 20, aggregateBy: ['ip', 'domain'] },
};

const MAX_BODY = 20_000;
const BATCH = 50;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[A-Za-z]{2,}$/;
const PHONE = /^(?=(?:\D*\d){7})[0-9+()\-.\s]{7,40}$/;
const SERVICES = {
  website: 'Website',
  portal: 'Business portal',
  google: 'Google Business Profile',
  ads: 'Digital advertising',
  ai: 'AI solution',
  unsure: 'Not sure yet',
};

const reply = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

const sha = (value) => createHash('sha256').update(value).digest();
function authorised(req, token) {
  const given = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  return Boolean(given) && timingSafeEqual(sha(given), sha(token));
}

/** Plain text only: trims, caps the length and drops control characters (newlines are kept). */
const text = (value, max) =>
  typeof value === 'string' ? value.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').trim().slice(0, max) : '';

async function readJson(req) {
  const raw = await req.text();
  if (raw.length > MAX_BODY) return null;
  try {
    const body = JSON.parse(raw);
    return body && typeof body === 'object' && !Array.isArray(body) ? body : null;
  } catch {
    return null;
  }
}

async function submit(req, store) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return reply(403, { error: 'Please use the form on our website.' });
  const body = await readJson(req);
  if (!body) return reply(400, { error: 'That message could not be read.' });
  // Honeypot: people never see this field. Pretend it worked so bots don't adapt.
  if (text(body.website_url, 200)) return reply(201, { ok: true });

  const enquiry = {
    id: String(body.id || '').toLowerCase(),
    receivedAt: new Date().toISOString(),
    name: text(body.name, 160),
    business: text(body.business, 160),
    email: text(body.email, 200),
    phone: text(body.phone, 40),
    services: [...new Set(Array.isArray(body.services) ? body.services : [])].filter((s) => Object.hasOwn(SERVICES, s)).map((s) => SERVICES[s]),
    timeline: text(body.timeline, 120),
    message: text(body.message, 5000),
    page: text(body.page, 200) || undefined,
  };
  if (!ID.test(enquiry.id)) return reply(400, { error: 'That message could not be read.' });
  if (!enquiry.name) return reply(422, { error: 'Please add your name.', field: 'name' });
  if (!enquiry.email && !enquiry.phone) return reply(422, { error: 'Please add an email address or phone number.', field: 'email' });
  if (enquiry.email && !EMAIL.test(enquiry.email)) return reply(422, { error: 'Please check your email address.', field: 'email' });
  if (enquiry.phone && !PHONE.test(enquiry.phone)) return reply(422, { error: 'Please check your phone number.', field: 'phone' });
  if (!enquiry.services.length && !enquiry.message) return reply(422, { error: 'Pick at least one option or describe your project.', field: 'message' });

  // onlyIfNew: a double click or a retry with the same id is stored once.
  await store.setJSON(enquiry.id, enquiry, { onlyIfNew: true });
  // Optional instant push to the Operations Centre when it is configured
  // and reachable (OPS_EVENTS_URL, e.g. https://ops.example.com/api/integrations/website/events).
  // Fire-and-forget: the mailbox pull remains the source of truth.
  const opsUrl = process.env.OPS_EVENTS_URL || '';
  if (opsUrl) {
    try {
      await fetch(opsUrl, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${token}`,
          'x-event-id': `enq-${enquiry.id}`,
          'x-timestamp': String(Date.now()),
        },
        body: JSON.stringify({ type: 'enquiry.received', enquiry }),
      });
    } catch {
      /* unreachable Ops Centre — the scheduled pull will collect it */
    }
  }
  return reply(201, { ok: true });
}

async function collect(store) {
  const { blobs } = await store.list();
  const items = await Promise.all(blobs.slice(0, BATCH).map(({ key }) => store.get(key, { type: 'json' })));
  return reply(200, { enquiries: items.filter(Boolean), waiting: blobs.length });
}

async function confirm(req, store) {
  const body = await readJson(req);
  const ids = body?.ids;
  if (!Array.isArray(ids) || ids.length > BATCH || !ids.every((id) => typeof id === 'string' && ID.test(id))) {
    return reply(400, { error: 'Expected { ids: [...] }' });
  }
  await Promise.all(ids.map((id) => store.delete(id)));
  return reply(200, { deleted: ids.length });
}

export default async (req) => {
  const token = process.env.WORKSPACE_SYNC_TOKEN || '';
  // Not connected yet: refuse rather than accept enquiries nobody would collect.
  if (token.length < 32) return reply(503, { error: 'The enquiry form is not connected yet.' });
  if (req.method !== 'POST' && !authorised(req, token)) return reply(401, { error: 'Unauthorised' });
  try {
    const store = getStore({ name: 'enquiries', consistency: 'strong' });
    if (req.method === 'POST') return await submit(req, store);
    if (req.method === 'GET') return await collect(store);
    if (req.method === 'DELETE') return await confirm(req, store);
    return reply(405, { error: 'Method not allowed' });
  } catch (error) {
    console.error('enquiries failed:', error?.message); // never log visitor details
    return reply(500, { error: 'Something went wrong on our side.' });
  }
};
