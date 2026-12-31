// The front page left open while something happens in another Cloistr app.
// Unlike App.test.tsx this uses the real @cloistr/ui and @cloistr/auth, so it
// fails if an upgrade stops an open page from noticing. The other app is a
// second copy of the library that shares only the cookies.
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

declare const jsdom: { reconfigure(options: { url: string }): void }

const SIGNER = 'https://signer.test.cloistr.xyz'
const ME = 'ab'.repeat(32)
const SOMEONE_ELSE = 'cd'.repeat(32)

let asked: string[]

async function otherApp() {
  vi.resetModules()
  return import('@cloistr/ui')
}

const look = () => window.dispatchEvent(new Event('focus'))
const heading = () => screen.getByRole('heading', { level: 1 }).textContent
const logouts = () => asked.filter((url) => url.endsWith('/session/logout')).length

beforeAll(() => jsdom.reconfigure({ url: 'https://test.cloistr.xyz/' }))

beforeEach(async () => {
  for (const cookie of document.cookie.split(';')) {
    const name = cookie.split('=')[0].trim()
    if (name) document.cookie = `${name}=; domain=.test.cloistr.xyz; path=/; max-age=0`
  }
  localStorage.clear()
  sessionStorage.clear()
  asked = []
  vi.stubGlobal('fetch', vi.fn(async (url: unknown) => {
    asked.push(String(url))
    return new Response(JSON.stringify({ authenticated: false }))
  }))
  Object.assign(window, {
    __CLOISTR_CONFIG__: {
      signerUrl: SIGNER, relayUrl: 'wss://relay.test.cloistr.xyz', baseDomain: 'test.cloistr.xyz',
      blossomUrl: 'https://files.test.cloistr.xyz', discoveryUrl: 'https://discover.test.cloistr.xyz',
      appUrl: 'https://test.cloistr.xyz', environment: 'staging', services: {},
    },
    nostr: { getPublicKey: async () => ME, signEvent: async (event: object) => ({ ...event, id: 'i', sig: 's' }) },
  })
  vi.spyOn(console, 'warn').mockImplementation(() => {})

  vi.resetModules()
  const { default: App } = await import('./App')
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /^sign in$/i }))
  fireEvent.click(await screen.findByRole('button', { name: /other ways to sign in/i }))
  fireEvent.click(await screen.findByRole('button', { name: /extension/i }))
  await waitFor(() => expect(heading()).toBe('Welcome back'), { timeout: 5000 })
  await waitFor(() => expect(document.cookie).toContain(ME))
  await new Promise((resolve) => setTimeout(resolve, 20))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('stays signed in when nothing happened elsewhere', async () => {
  look()
  await new Promise((resolve) => setTimeout(resolve, 200))
  expect(heading()).toBe('Welcome back')
})

it('shows the signed-out page after a sign-out in another app, without asking the signer again', async () => {
  const other = await otherApp()
  void other.endSignerSession(SIGNER)
  look()
  await waitFor(() => expect(heading()).toBe('Freedom as a Service'), { timeout: 3000 })
  expect(logouts(), 'only the other app asked').toBe(1)
})

it('shows the signed-out page when someone else signs in, and leaves their session alone', async () => {
  const other = await otherApp()
  other.saveSharedSession({ method: 'nip07', pubkey: SOMEONE_ELSE }, { signIn: other.beginSignIn() })
  look()
  await waitFor(() => expect(heading()).toBe('Freedom as a Service'), { timeout: 3000 })
  expect(document.body.textContent).not.toContain(ME.slice(0, 8))
  expect(other.getSharedSession()?.pubkey).toBe(SOMEONE_ELSE)
})
