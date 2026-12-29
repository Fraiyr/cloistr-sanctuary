'use strict';
// Smoke check, run after the shared smoke script in CI (see .gitlab-ci.yml).
//
// The image has no address defaults and @cloistr/collab-common fails closed:
// with an incomplete /config.js the page refuses to start and shows
// #cloistr-config-error. This checks the container the smoke job started was
// given a complete config, and that the page loads without that error.
//
// It then checks what only a real browser and the real nginx can
// (specs/sanctuary-core): phone and desktop layout, tap target size, and the
// plain files nginx must serve as themselves rather than as the app.
const { chromium } = require('playwright');

const URL_ = process.env.SMOKE_URL || 'http://appundertest:8080';
const REQUIRED = ['relayUrl', 'blossomUrl', 'discoveryUrl', 'signerUrl', 'environment', 'baseDomain'];
const MIN_TAP = 44; // px, WCAG 2.5.5 target size

const failures = [];
function check(ok, message) {
  if (!ok) failures.push(message);
}

// Layout facts for sanctuary's own content. The shared header and footer come
// from @cloistr/ui and are checked there, so only <main> is measured here.
async function layout(page) {
  return page.evaluate(() => {
    const main = document.querySelector('main');
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
    };
    const taps = main
      ? [...main.querySelectorAll('a, button')].filter(visible).map((el) => ({
          label: (el.innerText || el.getAttribute('aria-label') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 40),
          height: Math.round(el.getBoundingClientRect().height),
        }))
      : [];
    const cards = [...document.querySelectorAll('.services-grid > *')].map((c) => Math.round(c.getBoundingClientRect().top));
    return {
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      taps,
      rows: new Set(cards).size,
      cards: cards.length,
    };
  });
}

(async () => {
  // CHROMIUM_PATH is for running this outside CI against a local browser.
  const browser = await chromium.launch({
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  try {
    const page = await browser.newPage();
    const res = await page.request.get(`${URL_}/config.js`);
    const body = await res.text();
    const match = /__CLOISTR_CONFIG__\s*=\s*(\{.*\})/s.exec(body);
    if (!match) throw new Error(`/config.js has no __CLOISTR_CONFIG__ (HTTP ${res.status()})`);
    const config = JSON.parse(match[1]);
    const missing = REQUIRED.filter((k) => typeof config[k] !== 'string' || config[k] === '');
    if (missing.length) throw new Error(`/config.js is missing ${missing.join(', ')}`);

    await page.goto(URL_, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(2000);
    const banner = page.locator('#cloistr-config-error');
    if (await banner.count()) throw new Error(`page shows the config error: ${await banner.innerText()}`);
    console.log('[smoke] PASS: /config.js has every required value and the page shows no config error');

    // SN-U1, SN-U3: phone width.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(500);
    const phone = await layout(page);
    check(phone.sideways <= 0, `at 390 px the page scrolls sideways by ${phone.sideways} px`);
    check(phone.cards === 9 && phone.rows === 9, `at 390 px expected 9 cards in one column, got ${phone.cards} cards in ${phone.rows} rows`);
    const small = phone.taps.filter((t) => t.height < MIN_TAP);
    check(small.length === 0, `at 390 px these are under ${MIN_TAP} px tall: ${small.map((t) => `${t.label} (${t.height} px)`).join(', ')}`);

    // SN-N2: the create-account button is on screen without scrolling.
    const firstStep = async () => page.evaluate(() => {
      const b = document.querySelector('.newcomer-button');
      return b ? Math.round(b.getBoundingClientRect().bottom) : null;
    });
    const phoneStep = await firstStep();
    check(phoneStep !== null && phoneStep <= 844, `at 390 x 844 the create-account button ends at ${phoneStep} px, below the screen`);

    // SN-U2: desktop width.
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.waitForTimeout(500);
    const desk = await layout(page);
    check(desk.sideways <= 0, `at 1400 px the page scrolls sideways by ${desk.sideways} px`);
    const deskStep = await firstStep();
    check(deskStep !== null && deskStep <= 900, `at 1400 x 900 the create-account button ends at ${deskStep} px, below the screen`);
    check(desk.cards === 9 && desk.rows === 3, `at 1400 px expected 9 cards three to a row, got ${desk.cards} cards in ${desk.rows} rows`);

    // SN-P2, SN-P3: plain files served as themselves.
    const health = await page.request.get(`${URL_}/health`);
    check(health.status() === 200 && (await health.text()).trim() === 'ok', `/health answered ${health.status()}`);
    const robots = await page.request.get(`${URL_}/robots.txt`);
    const robotsType = robots.headers()['content-type'] || '';
    check(robots.status() === 200 && robotsType.startsWith('text/plain'), `/robots.txt answered ${robots.status()} as ${robotsType || 'no type'}, not plain text`);

    // SN-O2, SN-O3: link preview tags carry this deployment's address, and
    // the image they point at is served as a PNG.
    const html = await (await page.request.get(`${URL_}/`)).text();
    const tag = (key) => (new RegExp(`<meta (?:property|name)="${key}" content="([^"]*)"`).exec(html) || [])[1];
    check(tag('og:url') === `${config.appUrl}/`, `og:url is ${tag('og:url')}, expected ${config.appUrl}/`);
    check(tag('og:image') === `${config.appUrl}/og-image.png`, `og:image is ${tag('og:image')}, expected ${config.appUrl}/og-image.png`);
    check(!html.includes('__CLOISTR_APP_URL__'), 'index.html still holds the __CLOISTR_APP_URL__ placeholder');
    const image = await page.request.get(`${URL_}/og-image.png`);
    check(image.status() === 200 && image.headers()['content-type'] === 'image/png', `/og-image.png answered ${image.status()} as ${image.headers()['content-type']}`);

    if (failures.length) throw new Error(failures.join('; '));
    console.log('[smoke] PASS: layout at 390 and 1400 px, tap targets, /health, /robots.txt and link preview');
  } catch (err) {
    console.error(`[smoke] FAIL: ${err.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
