import { describe, it, expect } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import { useBackend, server, open, signedIn, heading, goTo, card, iconButton, setValue, choose, DAY, HOUR } from './harness'

useBackend()
const soon = (ms) => new Date(Date.now() + ms).toISOString()
const tasksOf = async (user) => (await user.ok('GET', '/tasks')).tasks
const titleInput = () => screen.getByPlaceholderText('e.g. Assignment 2 — Graphs')
const deadlineInput = () => document.querySelector('input[type="datetime-local"]')

async function withTask(fields = {}) {
  const user = await signedIn()
  const course = await user.course('Networks')
  const task = await user.task(course._id, { title: 'Lab report', ...fields })
  return { user, course, task }
}

describe('tasks page', () => {
  it('lists tasks with their course and marks overdue ones', async () => {
    const { user, course } = await withTask({ deadline: soon(-DAY) })
    await user.task(course._id, { title: 'Quiz prep' })
    await open('/tasks')
    const late = await card('Lab report')
    expect(late.textContent).toContain('Networks')
    expect(late.textContent).toContain('Overdue')
    expect((await card('Quiz prep')).textContent).not.toContain('Overdue')
    screen.getByText(/1 overdue/)
  })

  it('adds a task with the local time the user picked', async () => {
    const user = await signedIn()
    await user.course('Networks')
    const { ui } = await open('/tasks')
    await ui.click((await screen.findAllByRole('button', { name: /add task/i }))[0])
    const dialog = await screen.findByRole('dialog')
    await ui.type(titleInput(), 'Subnetting')
    await choose(ui, within(dialog).getAllByRole('combobox')[1], 'Networks')
    setValue(deadlineInput(), '2031-04-05T17:45')
    await ui.click(within(dialog).getByRole('button', { name: 'Add Task' }))
    const added = await card('Subnetting')
    expect(added.textContent).toContain('Networks')
    expect(added.textContent).toMatch(/Apr 5, 2031.*05:45 PM/)
    expect((await tasksOf(user))[0].deadline).toBe('2031-04-05T12:45:00.000Z') // tests run at UTC+5
  })

  it('does not move the deadline when an edit leaves it alone', async () => {
    const { user } = await withTask({ deadline: '2031-04-05T12:45:00.000Z' })
    const { ui } = await open('/tasks')
    for (const title of ['Lab report v2', 'Lab report v3']) {
      const current = await screen.findByText(/^Lab report/)
      await ui.click(iconButton(current.closest('[data-slot="card"]'), 'pencil'))
      await screen.findByRole('dialog')
      expect(deadlineInput().value).toBe('2031-04-05T17:45')
      await ui.clear(titleInput())
      await ui.type(titleInput(), title)
      await ui.click(screen.getByRole('button', { name: 'Save Changes' }))
      await card(title)
    }
    expect((await tasksOf(user))[0].deadline).toBe('2031-04-05T12:45:00.000Z')
  })

  it('saves completion only when the user confirms', async () => {
    const { user } = await withTask()
    const { ui } = await open('/tasks')
    await ui.click(within(await card('Lab report')).getByRole('button', { name: /mark as done/i }))
    expect((await tasksOf(user))[0].state).toBe('PENDING')
    await ui.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(async () => expect((await tasksOf(user))[0].state).toBe('DONE'))
    screen.getByText(/0 pending/)
  })

  it('searches, and deletes after confirmation', async () => {
    const { user, course } = await withTask()
    await user.task(course._id, { title: 'Essay' })
    const { ui } = await open('/tasks')
    await card('Essay')
    await ui.type(screen.getByPlaceholderText('Search tasks…'), 'ess')
    expect(screen.queryByText('Lab report')).toBeNull()
    await ui.click(iconButton(await card('Essay'), 'trash-2'))
    const dialog = await screen.findByRole('dialog')
    expect((await tasksOf(user)).length).toBe(2)
    await ui.click(within(dialog).getByRole('button', { name: 'Delete' }))
    await waitFor(async () => expect((await tasksOf(user)).map((t) => t.title)).toEqual(['Lab report']))
  })
})

describe('courses page', () => {
  it('makes a new course usable for tasks straight away', async () => {
    await signedIn()
    const { ui } = await open('/courses')
    await ui.click((await screen.findAllByRole('button', { name: /add course/i }))[0])
    let dialog = await screen.findByRole('dialog')
    await ui.type(within(dialog).getByLabelText(/course name/i), 'Robotics')
    await ui.click(within(dialog).getByRole('button', { name: 'Add Course' }))
    await card('Robotics')

    await goTo(ui, 'Tasks')
    await ui.click((await screen.findAllByRole('button', { name: /add task/i }))[0])
    dialog = await screen.findByRole('dialog')
    await choose(ui, within(dialog).getAllByRole('combobox')[1], 'Robotics')
  })

  it('removes a course and its tasks everywhere', async () => {
    await withTask()
    const { ui } = await open('/courses')
    await ui.click(iconButton(await card('Networks'), 'trash-2'))
    await ui.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remove' }))
    await screen.findByText(/no courses found/i)
    await goTo(ui, 'Tasks')
    await screen.findByText(/no tasks found/i)
  })
})

describe('dashboard, calendar and alerts', () => {
  it('raises an alert for work due within a day, which can be dismissed for good', async () => {
    const { user } = await withTask({ deadline: soon(3 * HOUR) })
    const view = await open('/dashboard')
    const alert = await screen.findByText(/is due within 24 hours/)
    await view.ui.click(iconButton(alert.closest('div.flex.items-center.gap-3'), 'x'))
    await waitFor(() => expect(screen.queryByText(/is due within 24 hours/)).toBeNull())
    view.unmount()
    await open('/dashboard')
    await screen.findByText('Upcoming')
    await waitFor(async () => expect((await user.ok('GET', '/notifications')).count).toBe(0))
    expect(screen.queryByText(/is due within 24 hours/)).toBeNull()
  })

  it('shows the unread count on the bell and clears it with "Read all"', async () => {
    const { user } = await withTask({ deadline: soon(3 * HOUR) })
    const { ui } = await open('/tasks')
    const bell = await screen.findByTitle('Notifications')
    await waitFor(() => expect(bell.textContent).toBe('1'))
    await ui.click(bell)
    await ui.click(await screen.findByTitle('Mark all as read'))
    await screen.findByText('All caught up!')
    expect((await user.ok('GET', '/notifications')).unreadCount).toBe(0)
  })

  it('shows a task on the calendar with its details', async () => {
    const today = new Date()
    today.setHours(23, 0, 0, 0)
    await withTask({ deadline: today.toISOString(), description: 'Bring printouts' })
    const { ui } = await open('/calendar')
    await ui.click((await screen.findAllByTitle('Lab report'))[0])
    const details = await screen.findByRole('dialog', { name: 'Task details' })
    expect(details.textContent).toContain('Bring printouts')
    expect(details.textContent).toContain('Networks')
  })
})

describe('study sessions', () => {
  it('runs one timed session at a time and records it when completed', async () => {
    await signedIn()
    const { ui } = await open('/study-sessions')
    await ui.click(await screen.findByRole('button', { name: /start a session/i }))
    await ui.type(await screen.findByPlaceholderText('e.g. Chapter 3 — Calculus'), 'Graph theory')
    await ui.click(screen.getByRole('button', { name: '25 min' }))
    await ui.click(screen.getByRole('button', { name: /start session/i }))
    await screen.findByText('Session in progress')
    screen.getByText(/^2[45]:\d\d$/)
    expect(screen.getByRole('button', { name: /new session/i }).disabled).toBe(true)
    await ui.click(screen.getByRole('button', { name: /mark complete/i }))
    await screen.findByText('History')
    expect((await card('Graph theory')).textContent).toContain('Completed')
  })
})

describe('Google Classroom page', () => {
  it('imports coursework, and lets the user stop tracking a course', async () => {
    await signedIn()
    await server.classroom({
      courses: [{ id: 'c1', name: 'Compilers', courseState: 'ACTIVE', alternateLink: 'https://classroom.google.com/c/c1' }],
      courseWork: { c1: [{ id: 'w1', title: 'Parser', state: 'PUBLISHED', dueDate: { year: 2031, month: 1, day: 2 } }] },
    })
    const { ui } = await open('/sync-gcr')
    await ui.click(await screen.findByRole('button', { name: /connect google classroom/i }))
    await ui.click(await screen.findByRole('button', { name: /sync now/i }))
    await screen.findByText(/1 course · 1 task imported/)
    await goTo(ui, 'Courses')
    const link = (await card('Compilers')).querySelector('a')
    expect(link.getAttribute('href')).toBe('https://classroom.google.com/c/c1')
    expect(link.closest('button')).toBeNull()
    await goTo(ui, 'Tasks')
    await card('Parser')

    await goTo(ui, 'Sync GCR')
    await ui.click(await screen.findByRole('checkbox'))
    await goTo(ui, 'Tasks')
    await screen.findByText(/no tasks found/i)
  })
})

describe('disconnecting Google Classroom', () => {
  it('asks first, and only disconnects when confirmed', async () => {
    const user = await signedIn()
    await user.ok('POST', '/gcr/connect', { access_token: 't' })
    const { ui } = await open('/sync-gcr')
    const connected = async () => (await user.ok('GET', '/gcr/status')).connected
    const ask = async () => {
      await ui.click(await screen.findByRole('button', { name: 'Disconnect' }))
      return within(await screen.findByRole('dialog'))
    }
    await ui.click((await ask()).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(await connected()).toBe(true)
    await ui.click((await ask()).getByRole('button', { name: 'Disconnect' }))
    await screen.findByText('Not Connected')
    expect(await connected()).toBe(false)
  })
})

describe('expired app session', () => {
  it('returns to the login page even from a Classroom action', async () => {
    const user = await signedIn()
    await user.ok('POST', '/gcr/connect', { access_token: 't' })
    const { ui } = await open('/sync-gcr')
    const sync = await screen.findByRole('button', { name: /sync now/i })
    localStorage.setItem('token', 'expired')
    const location = window.location
    delete window.location
    window.location = { href: location.href, origin: location.origin }
    try {
      await ui.click(sync)
      await waitFor(() => expect(window.location.href).toBe('/login'))
    } finally {
      window.location = location
    }
  })
})

describe('suggested tasks', () => {
  it('treats a date without a time as the end of that day', async () => {
    const user = await signedIn()
    const course = await user.course('AI')
    await user.ok('POST', '/gcr/connect', { access_token: 't' })
    await server.classroom({
      courses: [{ id: 's1', name: 'Seminar', courseState: 'ACTIVE' }],
      announcements: { s1: [{ id: 'a', text: 'read' }] },
    })
    await server.set({ gemini: JSON.stringify([{ title: 'Essay', deadline: '2031-03-04', courseId: course._id }]) })
    const { ui } = await open('/sync-gcr')
    await ui.click(await screen.findByRole('button', { name: /sync now/i }))
    await screen.findByText(/sync complete/i)
    await ui.click(screen.getByRole('button', { name: /extract tasks/i }))
    await ui.click(await screen.findByRole('button', { name: /add task/i }))
    await waitFor(async () => expect((await user.ok('GET', '/tasks')).tasks[0]?.deadline).toBe('2031-03-04T18:59:00.000Z'))
  })
})

describe('markup', () => {
  it.each(['/tasks', '/courses'])('has no button inside a button on %s', async (path) => {
    await withTask()
    await open(path)
    await card(path === '/tasks' ? 'Lab report' : 'Networks')
    expect(document.querySelectorAll('button button, a button, button a').length).toBe(0)
  })
})
