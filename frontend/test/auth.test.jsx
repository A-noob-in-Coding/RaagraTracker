import { describe, it, expect } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { useBackend, server, open, signedIn, heading, goTo, google, CLIENT_ID } from './harness'

useBackend()
const loginPage = () => heading('Welcome back')
const dashboard = () => heading(/Good (morning|afternoon|evening)/)

describe('signing in', () => {
  it('sends visitors who are not signed in to the login page', async () => {
    for (const path of ['/', '/dashboard', '/tasks', '/profile', '/home']) {
      const view = await open(path)
      await loginPage()
      view.unmount()
    }
  })

  it('does not trust a stored token that the server rejects', async () => {
    localStorage.setItem('token', 'stale')
    localStorage.setItem('user', JSON.stringify({ name: 'Ghost', email: 'g@test.local' }))
    await open('/dashboard')
    await loginPage()
  })

  it('signs up by email with the mailed code, logs out and logs back in', async () => {
    const { ui } = await open('/signup')
    await ui.type(screen.getByPlaceholderText('Full Name'), 'Ada Lovelace')
    await ui.type(screen.getByPlaceholderText('name@example.com'), 'ada@test.local')
    await ui.type(screen.getByPlaceholderText(/Password/), 'engine-1842')
    await ui.click(screen.getByRole('button', { name: /continue with email/i }))
    await heading('Check your inbox')

    const code = server.codeIn((await server.mailTo('ada@test.local'))[0])
    await ui.click(document.getElementById('otp-digit-0'))
    await ui.keyboard(code)
    await ui.click(screen.getByRole('button', { name: /verify/i }))
    expect((await dashboard()).textContent).toContain('Ada Lovelace')

    await ui.click(screen.getAllByTitle('Log out')[0])
    await loginPage()
    await ui.type(screen.getByPlaceholderText('name@example.com'), 'ada@test.local')
    await ui.type(screen.getByPlaceholderText('Password'), 'wrong-password')
    await ui.click(screen.getByRole('button', { name: 'Sign In' }))
    await screen.findByText(/invalid/i)

    await ui.clear(screen.getByPlaceholderText('Password'))
    await ui.type(screen.getByPlaceholderText('Password'), 'engine-1842')
    await ui.click(screen.getByRole('button', { name: 'Sign In' }))
    await dashboard()
  })

  it.each([['/login'], ['/signup']])('goes straight to the dashboard after Google sign-in on %s', async (path) => {
    const email = `google${path.slice(1)}@test.local`
    google.userInfo = { sub: email, email, name: 'Grace Hopper' }
    await server.set({ tokens: { [google.accessToken]: { aud: CLIENT_ID, sub: email, email, email_verified: 'true' } } })
    const { ui } = await open(path)
    await ui.click(screen.getByRole('button', { name: /continue with google/i }))
    await dashboard()
    await goTo(ui, 'Sync GCR')
    await screen.findByText('Google Classroom Connected')
  })
})

describe('profile', () => {
  it('shows a new display name across the app', async () => {
    const user = await signedIn()
    const { ui } = await open('/profile')
    const name = await screen.findByPlaceholderText('Your name')
    await ui.clear(name)
    await ui.type(name, 'Katherine')
    await ui.click(screen.getByRole('button', { name: /save changes/i }))
    await screen.findByText('Katherine')
    expect((await user.ok('GET', '/auth/me')).user.name).toBe('Katherine')
  })

  it('deletes the account only after typing CONFIRM', async () => {
    const user = await signedIn()
    const { ui } = await open('/profile')
    await ui.click(await screen.findByRole('button', { name: /delete account/i }))
    const confirm = screen.getByRole('button', { name: /delete my account/i })
    await ui.click(confirm)
    expect((await user.call('GET', '/auth/me')).status).toBe(200)
    await ui.type(screen.getByPlaceholderText('Type CONFIRM here'), 'CONFIRM')
    await ui.click(confirm)
    await loginPage()
    await waitFor(async () => expect((await user.call('GET', '/auth/me')).status).not.toBe(200))
  })
})
