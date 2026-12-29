// Tests for specs/sanctuary-core/requirements.md. Each test names the
// requirement it asserts. The shared header, footer, auth and config packages
// are replaced with small stand-ins so these tests check sanctuary's own page,
// not @cloistr/ui (which has its own tests and is checked live by the walk).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const FULL = {
  relayUrl: 'wss://relay.test.example',
  services: {
    space: 'https://space.test.example',
    tasks: 'https://tasks.test.example',
    pages: 'https://pages.test.example',
    stash: 'https://stash.test.example',
    email: 'https://email.test.example',
    vault: 'https://vault.test.example',
    me: 'https://me.test.example',
    relay: 'https://relay-web.test.example',
    discover: 'https://discover.test.example',
  } as Record<string, string>,
}

const state = {
  config: FULL as { relayUrl?: string; services?: Record<string, string> },
  auth: { isConnected: false, pubkey: '' as string | null },
  resolving: false,
  toastError: vi.fn(),
}

vi.mock('@cloistr/collab-common/config', () => ({ getRuntimeConfig: () => state.config }))
vi.mock('@cloistr/ui/styles', () => ({}))
vi.mock('@cloistr/auth', () => ({ useNostrAuth: () => ({ authState: state.auth }) }))
vi.mock('@cloistr/ui/components', () => {
  const Pass = ({ children }: { children?: unknown }) => children
  return {
    SharedAuthProvider: Pass,
    ToastProvider: Pass,
    ThemeProvider: Pass,
    Header: () => <header data-testid="header" />,
    Footer: () => <footer data-testid="footer" />,
    Spinner: () => <div role="status" aria-label="Loading" />,
    useSharedSession: () => ({ isResolving: state.resolving }),
    useToast: () => ({ error: state.toastError }),
  }
})

// App reads /config.js once, when the module loads, so each test imports a
// fresh copy after setting the stand-in state.
async function renderApp(path = '/') {
  window.history.pushState({}, '', path)
  vi.resetModules()
  const { default: App } = await import('./App')
  return render(<App />)
}

const RETIRED = /\b(docs|sheets|slides|whiteboard)\b/i

beforeEach(() => {
  state.config = FULL
  state.auth = { isConnected: false, pubkey: '' }
  state.resolving = false
  state.toastError = vi.fn()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('signed-out landing page', () => {
  it('SN-S1 shows the heading and the nine service cards in order', async () => {
    await renderApp()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Freedom as a Service')
    const names = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    expect(names.slice(0, 9)).toEqual(['Identity', 'Space', 'Email', 'Stash', 'Pages', 'Tasks', 'Vault', 'Relay', 'Discovery'])
  })

  it('SN-S2 links every card except Relay to its configured address', async () => {
    await renderApp()
    const want: Record<string, string> = {
      Identity: FULL.services.me, Space: FULL.services.space, Stash: FULL.services.stash,
      Pages: FULL.services.pages, Discovery: FULL.services.discover,
      Email: FULL.services.email, Tasks: FULL.services.tasks, Vault: FULL.services.vault,
    }
    for (const [name, href] of Object.entries(want)) {
      const card = screen.getByRole('heading', { level: 3, name }).closest('a')
      expect(card, name).not.toBeNull()
      expect(card!.getAttribute('href')).toBe(href)
    }
    expect(screen.getByRole('heading', { level: 3, name: 'Relay' }).closest('a')).toBeNull()
  })

  it('SN-S3 shows the relay address as text and Copy puts it on the clipboard', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await renderApp()
    expect(screen.getByText(FULL.relayUrl).tagName).toBe('CODE')
    const button = screen.getByRole('button', { name: 'Copy relay address' })
    await act(async () => { fireEvent.click(button) })
    expect(writeText).toHaveBeenCalledWith(FULL.relayUrl)
    expect(button.textContent).toBe('Copied')
    await act(async () => { vi.advanceTimersByTime(2100) })
    expect(button.textContent).toBe('Copy')
  })

  it('SN-S4 says in plain words when copying fails', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await renderApp()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Copy relay address' })) })
    expect(state.toastError).toHaveBeenCalledWith('Could not copy. Select the address and copy it instead.')
  })

  it('SN-S5 sends the call to action to Identity sign-up', async () => {
    await renderApp()
    const cta = screen.getByText(/Claim Your @cloistr\.xyz Address/).closest('a')
    expect(cta!.getAttribute('href')).toBe(`${FULL.services.me}/register`)
  })

  it('SN-S7 names no retired app', async () => {
    const { container } = await renderApp()
    expect(container.textContent).not.toMatch(RETIRED)
    for (const a of container.querySelectorAll('a')) expect(a.getAttribute('href') ?? '').not.toMatch(RETIRED)
  })
})

describe('someone who has never heard of Nostr', () => {
  const before = (a: Node, b: Node) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

  it('SN-N1 explains Nostr in plain words above the service cards', async () => {
    await renderApp()
    const intro = screen.getByText(/Nostr is an open network/)
    expect(intro.textContent).toMatch(/key that you hold/)
    expect(before(intro, screen.getByRole('heading', { level: 3, name: 'Identity' }))).toBe(true)
  })

  it('SN-N2 offers account creation before the service cards', async () => {
    await renderApp()
    const button = screen.getByRole('link', { name: 'Create your free account' })
    expect(button.getAttribute('href')).toBe(`${FULL.services.me}/register`)
    expect(before(button, screen.getByRole('heading', { level: 3, name: 'Identity' }))).toBe(true)
  })

  it('SN-N3 card and feature text uses no unexplained protocol terms', async () => {
    const { container } = await renderApp()
    expect(container.textContent).not.toMatch(/NIP-\d|Blossom|inbox\/outbox|Nostr-native/i)
  })
})

describe('signed-in dashboard', () => {
  const PUBKEY = 'a'.repeat(8) + 'b'.repeat(48) + 'c'.repeat(8)

  it('SN-D1 shows the welcome, short key, profile link, featured Space and the workspace grid', async () => {
    state.auth = { isConnected: true, pubkey: PUBKEY }
    const { container } = await renderApp()
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Welcome back')
    expect(screen.getByText('aaaaaaaa…cccccccc')).toBeTruthy()
    expect(screen.getByText('View profile').closest('a')!.getAttribute('href')).toBe(FULL.services.me)
    expect(screen.getByRole('heading', { level: 2, name: 'Space' }).closest('a')!.getAttribute('href')).toBe(FULL.services.space)
    const grid = screen.getByRole('heading', { level: 2, name: 'Your workspace' }).parentElement!
    const apps = within(grid).getAllByRole('link').map((a) => [a.querySelector('.app-name')!.textContent, a.getAttribute('href')])
    expect(apps).toEqual([
      ['Tasks', FULL.services.tasks], ['Pages', FULL.services.pages], ['Stash', FULL.services.stash],
      ['Email', FULL.services.email], ['Vault', FULL.services.vault], ['Identity', FULL.services.me],
    ])
    expect(container.textContent).not.toMatch(RETIRED)
  })

  it('SN-D2 shows a spinner, not the landing page, while the session resolves', async () => {
    state.resolving = true
    await renderApp()
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy()
    expect(screen.queryByText('Freedom as a Service')).toBeNull()
    expect(screen.queryByText('Welcome back')).toBeNull()
  })
})

describe('configuration', () => {
  it('SN-C2 shows a service with no address as not configured, and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    state.config = { relayUrl: '', services: { ...FULL.services, stash: '' } }
    await renderApp()
    const stash = screen.getByRole('heading', { level: 3, name: 'Stash' }).parentElement!
    expect(stash.tagName).not.toBe('A')
    expect(stash.textContent).toContain('Not configured on this server')
    const relay = screen.getByRole('heading', { level: 3, name: 'Relay' }).parentElement!
    expect(relay.textContent).toContain('Not configured on this server')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(warn.mock.calls[0][0]).toMatch(/stash/)
    expect(warn.mock.calls[0][0]).toMatch(/relayUrl/)
    warn.mockRestore()
  })

  it('SN-C2 never links anywhere when the config is empty', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    state.config = {}
    const { container } = await renderApp()
    const hrefs = [...container.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(hrefs.every((h) => h === '/' || h === '')).toBe(true)
    expect(container.textContent).not.toMatch(/https?:\/\//)
  })
})

describe('other paths', () => {
  it('SN-P1 shows page not found with a way back for any other path', async () => {
    await renderApp('/no-such-page')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Page not found')
    expect(screen.getByRole('link', { name: 'Back to Cloistr' }).getAttribute('href')).toBe('/')
  })
})

describe('index.html link preview', () => {
  const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8')
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const meta = (key: string) =>
    doc.querySelector(`meta[property="${key}"], meta[name="${key}"]`)?.getAttribute('content') ?? null

  it('SN-O1 carries the Open Graph and Twitter card tags', () => {
    for (const key of ['og:title', 'og:description', 'og:type', 'og:url', 'og:image', 'og:image:alt']) {
      expect(meta(key), key).toBeTruthy()
    }
    expect(meta('twitter:card')).toBe('summary_large_image')
    expect(meta('og:image:width')).toBe('1200')
    expect(meta('og:image:height')).toBe('630')
  })

  it('SN-O1, SN-O3 builds preview addresses from the placeholder nginx fills in, never a fixed host', () => {
    expect(meta('og:url')).toBe('__CLOISTR_APP_URL__/')
    expect(meta('og:image')).toBe('__CLOISTR_APP_URL__/og-image.png')
    expect(html).not.toMatch(/https?:\/\/[a-z.]*cloistr\.xyz/)
  })

  it('SN-O4 title and description match the preview', () => {
    expect(doc.title).toBeTruthy()
    expect(meta('og:title')).toBe(doc.title)
    expect(meta('description')).toBeTruthy()
    expect(meta('og:description')).toBe(meta('description'))
    expect(meta('twitter:title')).toBe(doc.title)
    expect(meta('twitter:description')).toBe(meta('description'))
    expect(meta('og:image:alt')).toBe(meta('description'))
  })

  it('SN-O2 the preview image is a 1200 by 630 PNG in public/', () => {
    const png = readFileSync(join(__dirname, '..', 'public', 'og-image.png'))
    expect(png.subarray(1, 4).toString()).toBe('PNG')
    expect(png.readUInt32BE(16)).toBe(1200)
    expect(png.readUInt32BE(20)).toBe(630)
  })
})
