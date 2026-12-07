// Pawly: sends push notifications that are due (reminders and bookings 1 hour before).
// Supabase calls it every 5 minutes (see supabase/push.sql). Safe to call more often: nothing is sent twice.
// Needs secrets VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY (Edge Functions → Secrets).
// Only answers calls that carry the x-pawly-secret header from the database (see supabase/push_secret.sql).
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

webpush.setVapidDetails('mailto:support@pawly.app', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

let secret = '';
async function allowed(req: Request) {
  if (!secret) {
    const { data } = await db.from('push_config').select('secret').eq('id', 1).maybeSingle();
    secret = data?.secret ?? '';
  }
  const got = req.headers.get('x-pawly-secret') ?? '';
  if (!secret || got.length !== secret.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ secret.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (!(await allowed(req))) return new Response(JSON.stringify({ error: 'forbidden' }), { status: 401 });
  const { data: due, error } = await db.rpc('push_due');
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  let sent = 0, gone = 0;
  for (const d of due ?? []) {
    try {
      await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } },
        JSON.stringify({ title: d.title, body: d.body, tag: 'pawly-' + d.key }), { TTL: 3600, urgency: 'high' });
      sent++;
    } catch (e: any) {
      // 404/410: the phone removed this subscription (app deleted, notifications turned off)
      if (e?.statusCode === 404 || e?.statusCode === 410) { await db.from('push_subscriptions').delete().eq('endpoint', d.endpoint); gone++; continue; }
      console.error('push failed', e?.statusCode, e?.body);
      continue;   // try again on the next run
    }
    await db.from('push_sent').upsert({ endpoint: d.endpoint, key: d.key });
  }
  await db.rpc('push_cleanup');
  return new Response(JSON.stringify({ due: due?.length ?? 0, sent, gone }), { headers: { 'Content-Type': 'application/json' } });
});
