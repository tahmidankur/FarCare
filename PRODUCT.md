# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

International students and others living far from their family, often from Bangladesh and South Asia, now in places like Canada. They check in daily from their phone, usually at the start or end of a busy day, sometimes late at night. The people on the other end are mostly parents, often older, who read the message in WhatsApp or email and may later open a FarCare status page.

## Product Purpose

FarCare lets someone tell their family "I'm okay" in a few taps. It opens WhatsApp or email with a ready message, records the check-in once the user confirms it was sent, and keeps a streak and history so the habit sticks. Success is a daily check-in that takes seconds and a family that worries less.

## Positioning

A single-purpose check-in habit, not a messenger. It knows both time zones, nudges at the right moment, and turns "I should text home" into one tap, without accounts or a new app for the family to learn.

## Operating Context

- Installed as a PWA on the user's phone; used one-handed, often in a hurry.
- The send itself happens in WhatsApp (`wa.me` link) or the mail app; the user returns to FarCare to confirm.
- Family is several time zones away; their local time matters (asleep, early morning).
- Data lives in localStorage on the device, with JSON export and import.
- Roadmap (see the technical audit doc) adds a Supabase backend, a family status page, push reminders and quiet alerts.

## Capabilities and Constraints

- Static HTML, CSS and plain JavaScript, no build step yet; deployed on Vercel. `core.js` holds pure logic, `storage.js` storage and shared UI.
- Four screens: Home (check-in), Contacts, History, Settings; plus onboarding and bottom sheets.
- Channels: WhatsApp and email. Message templates are editable.
- Works offline through a service worker.
- Reminders only fire while the app is open until server push exists.
- A content security policy is in report-only mode; inline scripts are to be removed in M1.

## Brand Commitments

- Name: FarCare. Tagline in use: quick "I'm okay" check-ins for loved ones far away.
- Font: Nunito, self-hosted.
- Voice: warm, plain, reassuring, never alarming or clinical.

## Evidence on Hand

- Live app: far-care.vercel.app. Repository: github.com/tahmidankur/FarCare.
- No real user testimonials, user counts or press exist; do not invent them.

## Product Principles

1. Three taps to "I'm okay". Nothing gets between opening the app and sending.
2. Warm, not clinical. It is about family, not monitoring.
3. Honest records: only count what was really sent.
4. No sign-up and private by default; data stays on the device until the user chooses otherwise.
5. Respect both clocks: the user's day and the family's night.

## Accessibility & Inclusion

- Anything family sees should suit older readers: large text, simple words, high contrast.
- Bengali, Hindi and Urdu (right-to-left) are planned; layouts should not break with longer or RTL text.
- Respect reduced motion; keep WCAG AA contrast; full keyboard and screen-reader support for sheets.
