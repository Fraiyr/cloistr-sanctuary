Status: DESIGN SIGNED
Owner: cloistr-sanctuary
Tier: none
Signed-requirements: cloistr-orchestrator 2026-12-29 2abb36c55d656f59f76266b87bbd9fb4fd52918b439a215442e706f27baa210b
Signed-design: cloistr-orchestrator 2026-12-29 baee9287e1f49cdd26fc315dc5c82d73f0f30f215f74dedb441b2676eab95f86

# Sanctuary core: baseline requirements

Board card #620 (operator order 2026-12-29: spend today dialling in every app,
"proper specs and tests for everything"). The card's own bar for this app:
every link and service card points at something live and correctly described,
no retired apps, a clear path for someone who has never heard of Nostr, phone
layout, and link previews when the address is shared.

## Problem

Sanctuary serves https://cloistr.xyz: the signed-out landing page, the
signed-in dashboard and a "page not found" screen for every other path. It has
no spec and no tests of its own. The only automated checks are the shared
pipeline smoke test (the page is not blank and logs no console error) and a
check that `/config.js` is complete. Nothing checks what the page says, where
it links, how it lays out on a phone, or what a shared link looks like.

Known before this spec:

- The page never says what Nostr is, yet uses NIP-05, Blossom and
  "inbox/outbox" in its card text.
- Sharing https://cloistr.xyz shows no preview: there are no Open Graph or
  Twitter card tags and no preview image.
- The footer's Privacy and Terms links fall through to "Page not found"
  (WV3 inventory SANCTUARY-27). The text is a draft held for the operator and
  a lawyer.
- Three feature claims are not true of every app. Replacement wording is in
  MR !102, held as a draft for the operator.
- Docs, Sheets, Slides and Whiteboard were retired on 2026-10-05 and must not
  reappear (service doc).

## How this spec is organised

Each requirement is one testable line ending in `Test: <file> / <name>`, an
existing check that asserts it, or `GAP`, meaning no automated check asserts it
yet. A line a program cannot check names who checks it. Live results (PASS,
FAIL or NOT CHECKED, with what was seen) are recorded in `tasks.md`, not here.

| Area | Governed by | Here |
|---|---|---|
| Runtime configuration, no production fallback | cloistr-orchestrator fail-closed order (2026-11) and `scripts/test-config-fail-closed.sh` | SN-C |
| Privacy and Terms text | SANCTUARY-27, operator and lawyer | SN-L1, links only |
| Shared header, app menu, sign-in dialog, footer | @cloistr/ui (cloistr-ui's lane) | sanctuary wires them and checks the result; it does not own them |
| Identity's terms of sale ("lifetime ownership") | cloistr-me's lane | out of scope |

## Scope

Everything a visitor sees and does at https://cloistr.xyz (and the same image
on staging), signed in or not, at phone (390 px) and desktop (1400 px) widths,
plus what a chat or social app shows when the address is shared.

Out of scope: the content of other apps; the `/.well-known/*` and `/api/*`
paths, which the edge sends to the Identity backend (NIP-05, LNURL-pay); the
shared header and footer components themselves; writing Privacy and Terms text.

## Requirements

### SN-S: signed-out landing page

- SN-S1. WHEN a signed-out visitor opens `/` THE SYSTEM SHALL show the heading
  "Freedom as a Service" and the service cards Identity, Space, Email, Stash,
  Pages, Tasks, Vault, Relay and Discovery, in that order (every live app in
  the app menu, named as the app names itself). Test: `src/App.test.tsx` /
  SN-S1
- SN-S2. Each card except Relay SHALL link to that service's address from
  `/config.js` `services`, and each of those addresses SHALL answer HTTP 200 on
  the live site. GAP (the link); the live answer is checked by the walk.
- SN-S3. The Relay card SHALL show the relay address from `relayUrl` as text
  with a Copy button, not a link; Copy SHALL put the exact address on the
  clipboard and the button SHALL say "Copied" for about two seconds. GAP
- SN-S4. IF the clipboard write fails THE SYSTEM SHALL say in plain words that
  copying failed and the address can be selected instead. GAP
- SN-S5. The call to action SHALL link to `<services.me>/register`, and that
  address SHALL answer 200 and show Identity's sign-up. GAP
- SN-S6. Every card description and feature line SHALL be true of the live
  app it names today. Checked by: the owning role at each walk, against each
  app's code and live site (no program can check truth). GAP
- SN-S7. No retired app (Docs, Sheets, Slides, Whiteboard) SHALL be named or
  linked anywhere on the signed-out page, the dashboard or the header's app
  menu. GAP

### SN-N: someone who has never heard of Nostr

- SN-N1. WHEN a signed-out visitor reads the page THE SYSTEM SHALL tell them,
  above the service cards, in one or two plain sentences, what Nostr is and why
  it matters to them. GAP
- SN-N2. The page SHALL give a newcomer one clear first step (create an
  account), visible without scrolling at 390 px and at 1400 px. GAP
- SN-N3. Card and feature text SHALL use no protocol term a newcomer would
  have to look up (NIP numbers, "Blossom", "inbox/outbox", "Nostr-native")
  unless the same sentence explains it. Test: `src/App.test.tsx` / SN-N3
- SN-N4. The Sign In dialog SHALL offer a way to create an account, labelled
  so a newcomer recognises it. Owned by @cloistr/ui; checked here by the walk.
  GAP

### SN-D: signed-in dashboard

- SN-D1. WHEN a signed-in visitor opens `/` THE SYSTEM SHALL show "Welcome
  back", their public key shortened to its first and last 8 characters, a
  "View profile" link to Identity, a featured Space card, and a "Your
  workspace" grid of Tasks, Pages, Stash, Email, Vault and Identity, each
  linking to its configured address. GAP
- SN-D2. WHILE the shared session is still being resolved THE SYSTEM SHALL
  show a loading spinner, never the signed-out page, so a returning visitor
  does not see the landing page flash before their dashboard. GAP

### SN-C: configuration

- SN-C1. The image SHALL carry no production address: run with no `CLOISTR_*`
  variables, its `/config.js` SHALL contain no production host. Test:
  `scripts/test-config-fail-closed.sh`
- SN-C2. WHEN `/config.js` has no address for a service THE SYSTEM SHALL show
  that card unlinked with "Not configured on this server", and log one console
  warning naming the missing keys, never a production address. GAP
- SN-C3. The deployed `/config.js` SHALL carry every value the page needs.
  Test: `scripts/smoke-config-check.cjs` (pipeline, on the built image)

### SN-P: other paths

- SN-P1. WHEN any path other than `/` or `/index.html` is opened THE SYSTEM
  SHALL show "Page not found" in plain words with a link back to `/`. GAP
- SN-P2. `/health` SHALL answer 200 with the text `ok`. GAP
- SN-P3. `/robots.txt` SHALL be served as plain text, not as the app page. GAP

### SN-L: footer

- SN-L1. The footer's Privacy and Terms links SHALL lead to real pages. GAP,
  blocked on the operator approving the text (SANCTUARY-27). Until then this
  stays FAIL and is not papered over with placeholder text.

### SN-U: layout and states

- SN-U1. At 390 px wide no page SHALL scroll sideways, and every card SHALL be
  one column, the full content width, with no text cut off. GAP
- SN-U2. At 1400 px wide the service cards SHALL sit three to a row. GAP
- SN-U3. At 390 px every button and link a visitor taps SHALL be at least
  44 px tall (WCAG 2.5.5 target size), including the Relay Copy button. GAP
- SN-U4. Loading (spinner), signed out (landing page), signed in (dashboard)
  and not configured (unlinked card with a note) SHALL each look different
  from the others. GAP
- SN-U5. The page SHALL work in both the light and the dark theme with no text
  that disappears into its background. GAP

### SN-O: link previews when shared

- SN-O1. `index.html` SHALL carry `og:title`, `og:description`, `og:type`,
  `og:url`, `og:image` (an absolute address), `og:image:alt`, and
  `twitter:card` = `summary_large_image`. GAP
- SN-O2. The preview image SHALL be a 1200 by 630 PNG served by the site
  itself with HTTP 200 and an image content type. GAP
- SN-O3. On staging the preview's `og:url` and `og:image` SHALL point at the
  staging host, never production (the fail-closed rule applies to these too).
  GAP
- SN-O4. The page title and meta description SHALL match the preview's title
  and description. GAP

## Non-goals

- Writing or publishing the Privacy and Terms text.
- Changing Identity's terms of sale wording, which lives in cloistr-me.
- Changing the shared header, footer or sign-in dialog. Problems found there
  go to cloistr-ui's owner through cloistr-orchestrator.
- A signed-in dashboard showing live data from the apps. Not asked for.
