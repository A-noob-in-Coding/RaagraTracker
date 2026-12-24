// The whole app, rendered as in main.jsx, talking to the real backend. Only Google's popup and WebGL are faked.
import { createRequire } from 'node:module'
import { render, screen, cleanup, configure, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { vi, beforeAll, afterAll, afterEach } from 'vitest'
import api from '@/lib/api'
import App from '@/App.jsx'
import { ThemeProvider } from '@/context/ThemeContext'
import { AuthProvider } from '@/context/AuthContext'
import { TaskProvider } from '@/context/TaskContext'
import { NotificationProvider } from '@/context/NotificationContext'
import { StudySessionProvider } from '@/context/StudySessionContext'

export const google = { accessToken: 'g-token', userInfo: {} }
vi.mock('@react-oauth/google', () => ({
  useGoogleLogin: ({ onSuccess }) => () => onSuccess({ access_token: google.accessToken }),
}))
vi.mock('@/components/ui/prism/Prism', () => ({ default: () => null }))

const { startApp, DAY, HOUR, CLIENT_ID } = createRequire(import.meta.url)('../../backend/test/helpers/server.js')
export { DAY, HOUR, CLIENT_ID }

configure({ asyncUtilTimeout: 8000 })

class Observer {
  constructor(callback) { this.callback = callback }
  observe(target) { this.callback([{ isIntersecting: true, target }], this) }
  unobserve() {}
  disconnect() {}
}
window.IntersectionObserver = globalThis.IntersectionObserver = Observer
window.ResizeObserver = globalThis.ResizeObserver = Observer
window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
window.PointerEvent ??= window.MouseEvent
Element.prototype.scrollIntoView ??= () => {}
Element.prototype.getAnimations ??= () => []

const realFetch = globalThis.fetch
globalThis.fetch = (url, options) => {
  if (String(url).includes('googleapis.com/oauth2/v3/userinfo')) return Promise.resolve(Response.json(google.userInfo))
  if (String(url).startsWith('/')) return Promise.resolve(Response.json({ ok: true })) // frontend log shipping
  return realFetch(url, options)
}
vi.spyOn(console, 'log').mockImplementation(() => {})

// Pages refetch after the session is verified, so wait for the network to go quiet before touching them.
let pending = 0
let lastActivity = 0
const track = (delta) => (value) => { pending += delta; lastActivity = performance.now(); return value }
api.interceptors.request.use(track(1))
api.interceptors.response.use(track(-1), (error) => Promise.reject(track(-1)(error)))
export const settled = () => waitFor(() => {
  if (pending > 0 || performance.now() - lastActivity < 300) throw new Error('requests still running')
})

export let server
export function useBackend() {
  beforeAll(async () => {
    server = await startApp({ FRONTEND_URL: window.location.origin })
    api.defaults.baseURL = `${server.base}/api`
  })
  afterEach(async () => { await settled(); cleanup(); localStorage.clear() })
  afterAll(() => server.stop())
}

export async function open(path = '/') {
  localStorage.setItem('raagra_onboarding_done', '1')
  const view = render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider><AuthProvider><TaskProvider><StudySessionProvider><NotificationProvider>
        <App />
      </NotificationProvider></StudySessionProvider></TaskProvider></AuthProvider></ThemeProvider>
    </MemoryRouter>,
  )
  lastActivity = performance.now() // the first requests have not started yet
  await settled()
  return { ...view, ui: userEvent.setup() }
}

/** A user who already has a browser session. */
export async function signedIn(email) {
  const user = await server.user(email)
  localStorage.setItem('token', user.token)
  localStorage.setItem('user', JSON.stringify(user.profile))
  return user
}

export const heading = (name) => screen.findByRole('heading', { name })
export const goTo = async (ui, name) => ui.click((await screen.findAllByRole('link', { name }))[0])
export const card = async (title) => (await screen.findByText(title, { selector: '[data-slot="card"] *' })).closest('[data-slot="card"]')
export const iconButton = (container, icon) => container.querySelector(`svg.lucide-${icon}`).closest('button')
export const setValue = (element, value) => fireEvent.change(element, { target: { value } })
export async function choose(ui, trigger, option) {
  await ui.click(trigger)
  await ui.click(await screen.findByRole('option', { name: option }))
}
