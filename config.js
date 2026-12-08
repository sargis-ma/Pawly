/* Pawly settings.
 * Leave both values empty → the marketplace runs in DEMO mode (sample masters, data stays on this device).
 * Paste your Supabase project values → real shared marketplace with accounts, bookings and reviews.
 * Where to find them: Supabase → Project Settings → API → "Project URL" and "anon public" key.
 * The anon key is meant to be public; the database rules in supabase/schema.sql protect the data. */
window.PAWLY_CONFIG = {
  supabaseUrl: 'https://ccopgsyakfejmdevbqeq.supabase.co',
  supabaseAnonKey: 'sb_publishable_4yZEAUG0vhhZ4g9veuf0cg_XJphxP_r',
  // Phone for clinics/salons/shops who want to join (Профиль → «⋯» → «Помощь и сотрудничество»).
  // International format, e.g. '+374 91 123456'. Used for the «Позвонить» and «WhatsApp» buttons.
  // Public key for push notifications (supabase/push.sql). The private key is a secret in Supabase → Edge Functions → Secrets.
  vapidPublicKey: 'BBPGaicQZCPIe66FARtJO5Pu4hq63DfmpAvlVfao2ULY68rbzVi7M-hbUs_JX9yDS-B5Y-lwub1a2gEoGaqBwAs',
  partnerPhone: '+374 99 275834',
  // Accounts that see test tools (e.g. «Проверить push»). Your profile id from Supabase → Table Editor → profiles.
  // Error tracking (errors.js): the DSN from Sentry → Settings → Projects → pet-app → Client Keys (DSN).
  // Empty → error tracking is off. The DSN is meant to be public (it can only send reports, not read them).
  sentryDsn: 'https://e15327e87b4da98a2bed4c458373ba60@o4512566294740992.ingest.de.sentry.io/4512566324035664',
  adminIds: ['f313fa60-7b51-49c6-8cb3-8cce36dc4b18']
};
