---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: ["contacts.html","history.html","settings.html"]
---

# Surface brief: FarCare app screens (Home, Contacts, History, Settings, onboarding)

Mode: Operate. Users check in daily, one-handed, often in a hurry or late at night. Primary task: send "I'm okay" in three taps and confirm it sent. Secondary: manage contacts, read history, change settings. Family is often older parents in Bangladesh.

Constraints: static HTML/CSS/JS, no build step; Nunito (brand commitment); all existing behaviour, ids and tests keep working; WCAG AA; reduced motion; RTL-safe.

## Direction contract

THESIS: FarCare is the family wall calendar: each day you check in, the date gets a red marker circle. It refuses the category default of pastel cards around a big gradient button.

OWN-WORLD: White calendar-sheet ground, ink black #141414 rules and numerals, deep green masthead #0B5D3B, calendar red #D8232A for today, Fridays and the one primary action, grey #6B6B6B for secondary dates. Square-cornered ruled boxes with 2px ink borders, heavy Nunito 900 numerals, hand-drawn-looking red ring for "sent today". Each contact keeps one fixed colour (donated from the character catalog). Only today carries full colour; past days stay ink (donated from the Saville sleeve).

STORY: The user opens the app, sees today's date for them and for their family side by side, taps the red I'm okay, sends in WhatsApp, comes back, confirms, and watches today's date get circled. Over weeks the month fills with circles.

FIRST VIEWPORT: Green masthead (FarCare left, streak right). Month line with the Bangla month on the right. A two-column ruled date tile: You · city / Family · city, each with a huge numeral, weekday and time, plus a soft hint ("morning for her"). Full-width red I'm okay button directly under it. Contact chips. A compact month grid with day marks. Bottom tab bar with ink rule.

FORM: Grounded candidate 6 of 7 (the Bangla/English wall calendar). seed:2774f7f061862836. Signature move: the red marker ring drawn around today's date when a check-in is confirmed, and the month grid of rings in History. Three fixed day marks: solid ring sent, dashed ring waiting, blank missed (donated from the star atlas). History header names the span in view (donated from the lexicon). One dominant block per screen (donated from the guide map).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
