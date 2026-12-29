Status: DESIGN SIGNED
Owner: cloistr-sanctuary
Tier: none
Signed-requirements: cloistr-orchestrator 2026-12-29 2abb36c55d656f59f76266b87bbd9fb4fd52918b439a215442e706f27baa210b
Signed-design: cloistr-orchestrator 2026-12-29 baee9287e1f49cdd26fc315dc5c82d73f0f30f215f74dedb441b2676eab95f86

# Sanctuary core: tasks

Rule: an item is checked ONLY with an `Evidence:` line naming what was run
and what came back. An item left unchecked carries a `Blocked:` line.

All items are owned by cloistr-sanctuary unless they say otherwise. Order is
worst for users first.

## Live walk, 2026-12-29

Signed out at 390 and 1400 px, with HTTP checks of every linked address.
Signed in with the shared test account. Results per requirement:

| Req | Result | What was seen |
|---|---|---|
| SN-S1 | PASS | Heading and the six cards in order, both widths |
| SN-S2 | PASS | All five card links and the CTA answer 200 |
| SN-S3 | NOT CHECKED | Address and Copy shown; clipboard not exercised live |
| SN-S5 | PASS | me.cloistr.xyz/register answers 200, Identity sign-up |
| SN-S6 | FAIL | Space "join communities" (Space has none), Pages "your domain" (no custom domains), Discovery "hundreds" (4,198 listed), Relay "personal" (one shared relay with a box per user), dashboard Space "communities" |
| SN-S7 | PASS | No retired app on the page; the @cloistr/ui 0.52.2 app menu lists none |
| SN-N1 | FAIL | Nothing explains Nostr |
| SN-N2 | FAIL | The only sign-up button is below all six cards (about 2,700 px down at 390 px) |
| SN-N3 | FAIL | "NIP-05", "Blossom", "inbox/outbox" unexplained |
| SN-N4 | PASS | Sign In dialog offers "New here? Create an account" |
| SN-L1 | FAIL | /privacy and /terms show "Page not found" |
| SN-P1 | PASS | Unknown path shows "Page not found" and "Back to Cloistr" |
| SN-P3 | FAIL | /robots.txt returns the app page as text/html |
| SN-O1 | FAIL | No og: or twitter: tags |
| SN-O2 | FAIL | /og-image.png answers 404 |
| SN-U1 | PASS | At 390 px: sideways scroll 0 px, all six cards at x=32, 326 px wide; no console errors |
| SN-U2 | PASS | At 1400 px: cards at x=132, 519, 905, two rows of three |
| SN-U3 | FAIL | Measured heights at 390 px: Relay Copy 30 px (sanctuary). Shared header and footer (@cloistr/ui): logo link 26, Apps 36, Sign In 39, footer Privacy / Terms / Source 22 |
| SN-N4 note | (for cloistr-ui) | The dialog offers two different sign-up paths, "Create an account" and "Get started at signer.cloistr.xyz", while the page's own button goes to Identity sign-up. Three doors for a newcomer |

| SN-D1 | PASS | Signed in (test account), 390 and 1400 px: "Welcome back", key shown as cbba4bcf…d5145c31, View profile to me.cloistr.xyz, featured Space, workspace Tasks / Pages / Stash / Email / Vault / Identity all linked; no sideways scroll; no console errors |
| SN-D2 | PASS | Sampled every 250 ms after load: blank, then "Signing you in securely…", then the dashboard. The signed-out page never appeared |
| SN-U3 (signed in) | FAIL | "View profile" 41 px tall (sanctuary; fixed in T3) |
| SN-U4 | PASS | Loading, signed out, signed in and not-configured each render differently (walk, and component tests SN-D2 / SN-C2) |
| SN-U5 | NOT CHECKED | Only the default theme was walked |

## Tasks

- [x] T1. Component tests for today's behaviour (`src/App.test.tsx`), and a
  `test` job in the pipeline.
  Evidence: `npx vitest run` 2026-12-29: 15 passed. The 12 tests of existing
  behaviour pass on unchanged code; the 3 link-preview tests failed before T5
  (og:title null) and pass after.
- [x] T2. robots.txt (SN-P3).
  Evidence: `scripts/smoke-config-check.cjs` on the published image (latest,
  staging values): "/robots.txt answered 200 as text/html". On the built image
  with this change: PASS, Content-Type text/plain.
- [x] T3. Copy button and View profile link 44 px (SN-U3). View profile is on
  the signed-in page, which the pipeline check cannot reach; it is re-checked
  live in T8.
  Evidence: same check, published image: "Copy (30 px)" under 44. Built image:
  PASS.
- [x] T4. Layout checks at 390 and 1400 px in `scripts/smoke-config-check.cjs`
  (SN-U1, U2, U3), measuring sanctuary's own `<main>` only.
  Evidence: built image, staging values: "PASS: layout at 390 and 1400 px, tap
  targets, /health, /robots.txt and link preview".
- [x] T5. Link preview tags, nginx substitution and image (SN-O1 to O4).
  Evidence: published image: og:url and og:image undefined, /og-image.png 404.
  Built image with CLOISTR_APP_URL=https://staging.cloistr.xyz: og:url
  https://staging.cloistr.xyz/, og:image .../og-image.png, image 200 image/png
  1200x630. Built image with no settings: og:url "/", og:image
  "/og-image.png", no cloistr.xyz host in the page;
  `scripts/test-config-fail-closed.sh` 0 FAIL.
- [x] T5b. Startup guard (review of !104): the image refuses to start when
  CLOISTR_APP_URL is unset, ends in "/", or is not http(s), so a deployment
  cannot advertise a broken preview address. og:image:alt is the approved page
  description, verbatim.
  Evidence: `scripts/test-config-fail-closed.sh` on the published image:
  "FAIL refuses to start without CLOISTR_APP_URL", "FAIL refuses a
  CLOISTR_APP_URL ending in /". On the built image: 0 FAIL; log line
  "sanctuary: CLOISTR_APP_URL is not set ... Refusing to start." Live
  production and staging both set it (config.js appUrl https://cloistr.xyz
  and https://staging.cloistr.xyz, 2026-12-29).
- [ ] T6. Newcomer block, create-account button above the cards, plain card
  text and the three feature lines from !102 (SN-N1 to N3, SN-S6), in one
  draft MR replacing !102.
  Blocked: operator approval of the wording (cloistr-orchestrator is showing it).
- [ ] T7. Privacy and Terms pages (SN-L1).
  Blocked: operator approval of the text (SANCTUARY-27).
- [x] T8 (for T1 to T5b). Re-checked on the live site after !104 deployed.
  Evidence, cloistr.xyz 2026-12-29, master 3face72: signed out at 390 and
  1400 px, no sideways scroll, no tap target in <main> under 44 px, six cards
  one column / three to a row; og:url https://cloistr.xyz/, og:image
  https://cloistr.xyz/og-image.png answers 200 image/png 1200x630,
  twitter:card summary_large_image; /robots.txt 200 text/plain; no console
  errors. Signed in (test account, 390 px, measured after "Welcome back"):
  View profile 44 px, workspace cards 68 px, featured Space 156 px.
- [x] T9. `/version.json` (commit, ref, pipeline, builtAt), served no-store, so
  a deploy can be checked against the commit it serves (nightly audit
  2026-12-29). Same plugin and check as cloistr-me-ui.
  Evidence: `scripts/version-json-check.cjs` against live cloistr.xyz: FAIL
  (the app page comes back, not JSON). Against the built image: PASS, names the
  commit, Cache-Control no-store; the existing smoke and fail-closed checks
  still pass on that image.
- [ ] T8 for T9. Re-check /version.json on the live site after deploy.
- [ ] T8 for T6 (wording, !105 and draft !106).
  Blocked: !105 not merged yet; !106 waits on the operator.
