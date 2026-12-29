Status: DESIGN SIGNED
Owner: cloistr-sanctuary
Tier: none
Signed-requirements: cloistr-orchestrator 2026-12-29 5ba206020acbec62a551a3047eb0d45dbabc750096f2678cf328ba60c35ed0cb
Signed-design: cloistr-orchestrator 2026-12-29 baee9287e1f49cdd26fc315dc5c82d73f0f30f215f74dedb441b2676eab95f86

# Sanctuary core: design

How each requirement in `requirements.md` is met and checked. Sanctuary is one
React component file (`src/App.tsx`), one stylesheet (`src/index.css`), one
`index.html`, and an nginx template (`nginx.conf.template`) that writes
`/config.js` from `CLOISTR_*` variables at container start.

## 1. Tests

Three layers, each checking what the one below cannot.

1. **Component tests** (`src/App.test.tsx`, vitest + Testing Library + jsdom,
   `pnpm test`). They replace @cloistr/ui, @cloistr/auth and the config reader
   with small stand-ins and assert sanctuary's own output: which cards, in
   which order, linked where, what the not-configured and loading states show,
   the not-found page, and the head tags in `index.html`. Covers SN-S1 to S5,
   S7, D1, D2, C2, P1, O1, O4.
2. **Image check in a real browser** (`scripts/smoke-config-check.cjs`, run by
   the pipeline's smoke job against the built image with staging-shaped
   values). Extended to assert what only a real browser and the real nginx can:
   no sideways scroll and one column at 390 px, three columns at 1400 px, tap
   targets of at least 44 px, `/robots.txt` and `/health` content types, the
   preview image's size and type, and that `og:url` and `og:image` carry the
   staging host the job gave (SN-U1 to U3, P2, P3, O2, O3).
3. **Live walk** (signed out and signed in with the shared test account, under
   its lock). Checks what neither of the above can: that every linked address
   answers on the live site, the shared header's app menu, the sign-in dialog,
   and that descriptions are true (SN-S2 live part, S6, N4, U5). Results go in
   `tasks.md`.

`scripts/test-config-fail-closed.sh` stays as it is (SN-C1).

## 2. Link previews (SN-O)

`index.html` gets the Open Graph and Twitter card tags. The address in
`og:url` and `og:image` must be absolute, and must be the host the image is
deployed on, so the literal text `__CLOISTR_APP_URL__` is written in
`index.html` and nginx replaces it as it serves the page:

    sub_filter '__CLOISTR_APP_URL__' '${CLOISTR_APP_URL}';
    sub_filter_once off;

The template is already passed through envsubst at start, so this uses the
same `CLOISTR_APP_URL` the config uses. With no value set, the tags come out
as a relative path (`/og-image.png`): no production host, as the fail-closed
rule requires. `sub_filter` only applies to `text/html`, so `/config.js` and
assets are untouched.

The image is `public/og-image.png`, 1200 by 630, the logo and the page's
heading on the brand background, rendered once from an HTML file with
Playwright and committed as a PNG.

## 3. Newcomer path (SN-N)

A short block directly under the hero subtitle, before the cards:

> **New to Nostr?** Nostr is an open network where your account is a key that
> you hold, not a login a company can take away. One key signs you in to every
> app below, and to other Nostr apps too.

and a primary button "Create your free account" pointing at
`<services.me>/register`, so the first step is visible without scrolling
(SN-N2). The free claim is true: Identity gives a name of six or more
characters at no charge (live pricing, 2026-12-29).

Card text loses the terms a newcomer would have to look up (SN-N3) and the
claims that are false today (SN-S6):

| Card | Today | Proposed |
|---|---|---|
| Identity | Your @cloistr.xyz address—NIP-05 verification, Lightning payments, and the key to everything else. | Your @cloistr.xyz address: a name people can find you by, and a way to receive Bitcoin tips over Lightning. |
| Space | Your Nostr home. Follow people, join communities, and never miss a note from the people who matter. | Your social feed. Follow people and never miss a post from the ones who matter. |
| Stash | Encrypted file storage powered by Blossom. Upload, organize, and share—your files, your rules. | Files encrypted on your device before upload. Organize them in folders and share them with people you choose. |
| Pages | Build and publish websites and blogs. Your content, your domain, powered by Nostr. | Build and publish websites and blogs, signed with your key so they stay yours. |
| Relay | Your personal Nostr relay with inbox/outbox support. Control who can reach you. | The server that stores and passes on your posts and messages. Add this address to any Nostr app. |
| Discovery | Find the right relays for you. Compare speed, uptime, and policies across hundreds of relays. | Find relays that suit you. Compare speed, uptime and rules across thousands of them. |
| Dashboard, Space | Your Nostr social feed — posts, communities, and the people you follow. | Your social feed: posts from the people you follow. |
| Dashboard, Email | Your @cloistr.xyz email | Email at your @cloistr.xyz address |

The three feature lines are already rewritten in MR !102 and are not touched
here, so the two changes do not conflict.

## 4. Tap targets (SN-U3)

The Relay Copy button gets `min-height: 44px` and `min-width: 44px` at all
widths. Any other control under 44 px found by the walk gets the same.

## 5. robots.txt (SN-P3)

`public/robots.txt` allowing everything, so nginx serves the file instead of
falling through to the app.

## 6. Privacy and Terms (SN-L1)

No change. The footer comes from @cloistr/ui and points at `/privacy` and
`/terms`; the pages wait on approved text.

## Rejected

- **Writing the preview host into the image at build time.** It would bake one
  environment's address into the image, which is what the fail-closed work
  removed.
- **Rendering the preview tags from JavaScript.** Link preview crawlers do not
  run JavaScript, so tags added by React are never seen.
- **A separate Playwright suite in this repo for layout.** The pipeline's smoke
  job already starts the built image in Chromium; extending its check costs
  one script instead of a second browser job.
- **A long "What is Nostr" page.** The card asks for a clear path, not a
  lesson. Two sentences and one button; Identity's sign-up carries the rest.
- **Dropping the Relay card.** It is the one address a person needs to paste
  into another Nostr app, so it stays, described in plain words.
