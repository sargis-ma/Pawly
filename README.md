# Pawly
My main goal is to create an all-in-one app that helps pet owners manage their pets' daily care, health, and needs in one place, making pet ownership easier, more organized, and less stressful.

## Error tracking
`errors.js` sends app errors to Sentry (project pet-app) without personal data. It is on when `sentryDsn` in `config.js` is set. Add `?sentry-test` to the address to send a test error.
