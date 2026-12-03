# FarCare

A small web app for sending your family a quick "I'm okay" when you live far away, aimed at international students and anyone else whose family is a few time zones off.

Live: https://far-care.vercel.app

## How it works

Tap **I'm okay**, pick who to send it to and which message (edit it if you like), and FarCare opens WhatsApp (`wa.me` link), your email app, or your phone's share sheet with the message filled in. You still press send yourself. When you come back, FarCare asks whether it sent, and only confirmed check-ins count toward your history and streak.

## Features

- Multiple contacts, each with WhatsApp or email as the default
- Editable message templates, with a default message per person
- Share to any app (Messenger, Signal, iMessage…) through the phone's share sheet
- Check-in history and a daily streak
- A banner if you haven't checked in for more than a day
- Clocks for your time zone and your family's, with a hint when it's the middle of the night for them
- Every time zone your browser knows, with search, and your own detected automatically
- WhatsApp numbers checked and stored in international (E.164) format
- Daily reminder notification (only fires while the app is open)
- Export and import a JSON backup (import shows what it will replace and asks first; you can also restore during setup on a new phone)
- Installable as a PWA

All data stays on your device in IndexedDB. There's no account and no server. Data saved by older versions in `localStorage` is copied across once on first start and the old copy is left as it was.

## Running locally

```bash
npm install
npm run dev         # Vite dev server
npm run build       # type-check, then build to dist/
npm run preview     # serve the built app on port 4173
```

### Tests

```bash
npm run lint
npm run typecheck
npm test            # Vitest unit tests (pinned to America/Vancouver to catch DST bugs)
npx playwright install chromium webkit
npm run test:e2e    # Playwright on Android Chrome and iPhone Safari profiles
```

GitHub Actions runs lint, type-check, unit tests, Playwright and Lighthouse CI on every pull request.

## Files

- `index.html` - the app shell: splash, the view container and the bottom nav. No inline scripts
- `src/main.ts` - start-up: opens storage, starts the router, registers the service worker
- `src/router.ts` - client-side routes (`/`, `/people`, `/calendar`, `/settings`); the old `.html` addresses still work
- `src/views/` - one file per screen
- `src/ui.ts` - shared pieces: icons, toasts, sheets, the send flow, reminders, and event delegation (`data-action` attributes instead of inline handlers)
- `src/core.ts` - pure logic with no DOM: dates and streaks, phone and email checks, send links, backup validation. Unit-tested
- `src/storage.ts` - the store: reads from memory, saves to IndexedDB (Dexie) in order, falls back to `localStorage`
- `src/styles.css` - all styles
- `public/` - icons, self-hosted Nunito (`npm run fonts`), the web app manifest, and `sw-push.js` for notifications
- `vite.config.ts` - build, plus the generated Workbox service worker (pages wait at most 3 seconds for the network before using the saved copy)
- `vercel.json` - build settings, routes and security headers, including an enforced Content Security Policy

## Limitations

- Reminders need the app open; there's no push server.
- Data lives on one device, so export a backup if you clear your browser.

## Next

A private status link family could open to see your last check-in without you sending anything. That needs a small backend, probably Supabase.
