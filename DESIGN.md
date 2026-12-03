# FarCare design system: the family wall calendar

FarCare looks like the printed calendar that hangs in a family kitchen. The sheet is white, the lines are inked, the masthead is green, and today is marked in red. Every check-in circles its date, the way someone would with a pen.

All styles live in `style.css`. Pages have no inline `<style>` blocks.

## Colour

| Token | Value | Use |
|---|---|---|
| `--paper` | `#FFFFFF` | Page and card background |
| `--paper-2` | `#F3F2EE` | Soft buttons, pressed states |
| `--ink` | `#141414` | Text, rules, primary buttons |
| `--ink-2` / `--ink-3` | `#3A3A3A` / `#626262` | Secondary text and help text (AA on white) |
| `--rule-soft` | `#DCDAD4` | Light dividers inside lists |
| `--green` | `#0B5D3B` | Masthead, section labels, "done" states, theme colour |
| `--red` | `#D8232A` | Today, the "I'm okay" button, Fridays, streak |
| `--c1`–`--c5` | blue, green, clay, plum, rose | One fixed colour per contact, used for their square tile |

Older names (`--primary`, `--text`, `--surface` …) are aliases so older markup still resolves. New code should use the calendar names.

Red is reserved for today and for the one main action on a screen. Past and future dates are grey; only today is in full colour. Fridays print red, as on a Bangladeshi wall calendar.

## Type

Nunito (self-hosted variable font, weights 200–1000).

- Day numerals: weight 1000, `clamp(76px, 24vw, 104px)`.
- Page titles: 900.
- Body text: 16px minimum, since many readers are older parents.

## Shapes and lines

- Cards are boxes ruled in 1.5px ink, with square corners on the date tile and stats.
- Lists use ruled rows, not shadows.
- Contact avatars are solid square tiles with initials.
- Buttons and inputs are at least 48px high. The check-in button is 72px.

## Signature details

- **Marker ring.** When you check in, a hand-drawn red ring is drawn around today's date on the Today tile (`markerRing()` in `storage.js`). The drawing animation respects reduced motion.
- **Day marks** in the month grid (`monthGridHtml()`):
  - solid ring: sent;
  - dashed ring: waiting for you to confirm it sent;
  - no mark: no check-in.
  - Today has a red square outline.
- **Two clocks.** The Today tile shows your date and time beside your family's, so you can see at a glance if it is night for them.
- **Calendar header** names the span of the record, e.g. "7 check-ins · Nov 23 – Dec 2".

## Screens

| Tab | Page | Main block |
|---|---|---|
| Today | `index.html` | Date tile and the red "I'm okay" button |
| People | `contacts.html` | Contact cards with a Check In button |
| Calendar | `history.html` | Stats, month grid with Earlier / Later, then the list by day |
| Settings | `settings.html` | Ruled groups; the reset row is styled as danger |

Each screen has one dominant block. Secondary actions are outlined or soft.

On screens wider than 520px the app sits as a white sheet on the green background, at most 480px wide.

## Voice

Warm and plain. Say "people", not "contacts"; "check in", not "submit". Tell the user what will happen next, e.g. "Sends to Ammu by WhatsApp. You tap Send there."
