# FarCare design system: the family wall calendar

FarCare looks like the printed calendar that hangs in a family kitchen: a white sheet and inked lines, under a night-indigo masthead. Today is marked with a warm marigold lamp. Every check-in circles its date, the way someone would with a pen.

All styles live in `src/styles.css`. Pages have no inline `<style>` blocks.

## Logo

The mark is a bold, rounded **F** with a marigold dot for today: FarCare, full stop, you're okay.

- Master: `brand/farcare-mark.svg` (indigo F, marigold dot, transparent).
- App icon: `public/icons/icon-v2.svg`, plus PNGs at 192 and 512, maskable versions, `apple-touch-icon-v2.png` and `favicon-v2.ico`.
  - The `-v2` in the names makes installed apps and old caches fetch the new logo. Bump it whenever the icon artwork changes.
  - All rendered from `public/icons/icon-v2.svg` and `brand/icon-maskable.svg`.
- On indigo the F is white. The dot is always marigold `#F2A33A`.
- Keep clear space of at least the dot's diameter around the mark. Don't recolour the dot or separate it from the F.

## Colour

| Token | Value | Use |
|---|---|---|
| `--paper` | `#FFFFFF` | Page and card background |
| `--paper-2` | `#F3F2EE` | Soft buttons, pressed states |
| `--ink` | `#141414` | Text, rules, primary buttons |
| `--ink-2` / `--ink-3` | `#3A3A3A` / `#626262` | Secondary text and help text (AA on white) |
| `--rule-soft` | `#DCDAD4` | Light dividers inside lists |
| `--green` (indigo) | `#1F2A5C` | Masthead, splash, family's date, done states, theme colour |
| `--lamp` (marigold) | `#F2A33A` | Fills only: the "I'm okay" button, active tab bar, step bars. Text on it is indigo. |
| `--red` (amber) | `#C26A00` | Marker ring, today outline, large accent numerals |
| `--red-dk` | `#8F5100` | Accent text on white: today, Fridays |
| `--danger` | `#C62828` | Delete and reset only |
| `--c1`–`--c5` | blue, green, clay, plum, rose | One fixed colour per contact, used for their square tile |

`--green` and `--red` keep their old names so earlier rules still resolve. They now hold indigo and amber.

Marigold is only about 2:1 against white, so it is never used for text or thin lines on white. Past and future dates are grey; only today is in colour. Fridays print in the accent, as on a Bangladeshi wall calendar.

## Opening splash

`index.html` shows a full-screen indigo splash once per app session. It holds the mark, "FarCare" and "Tell home you're okay".

- The F rises in, then the dot pops in.
- It fades after about 1.3 seconds (0.5 with reduced motion, without the animation).
- It never blocks taps.
- The manifest's `background_color` is the same indigo, so the system launch screen and the splash match.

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

- **Marker ring.** When you check in, a hand-drawn amber ring is drawn around today's date on the Today tile (`markerRing()` in `src/ui.ts`). The drawing animation respects reduced motion.
- **Day marks** in the month grid (`monthGridHtml()`):
  - solid ring: sent;
  - dashed ring: waiting for you to confirm it sent;
  - no mark: no check-in.
  - Today has an amber square outline.
- **Two clocks.** The Today tile shows your date and time beside your family's, so you can see at a glance if it is night for them.
- **Calendar header** names the span of the record, e.g. "7 check-ins · Nov 23 – Dec 2".

## Screens

| Tab | Page | Main block |
|---|---|---|
| Today | `/` (`src/views/today.ts`) | Date tile and the marigold "I'm okay" button |
| People | `/people` (`src/views/people.ts`) | Contact cards with a Check In button |
| Calendar | `/calendar` (`src/views/calendar.ts`) | Stats, month grid with Earlier / Later, then the list by day |
| Settings | `/settings` (`src/views/settings.ts`) | Ruled groups; the reset row is styled as danger |

Each screen has one dominant block. Secondary actions are outlined or soft.

On screens wider than 520px the app sits as a white sheet on the indigo background, at most 480px wide.

## Voice

Warm and plain. Say "people", not "contacts"; "check in", not "submit". Tell the user what will happen next, e.g. "Sends to Ammu by WhatsApp. You tap Send there."
