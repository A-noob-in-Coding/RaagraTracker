# Raagra Tracker

A student productivity app that syncs with Google Classroom to keep courses, assignments, study sessions and deadline alerts in one place.

## Features

- Import courses and assignments from Google Classroom
- Suggest tasks from course announcements (read-only access; you choose what to add)
- Task list, calendar and deadline notifications
- Study session tracking
- Google or email sign-in, light and dark themes

## Screenshots

The images show demo data.

### Dashboard
![Dashboard](docs/screenshots/dashboard.png)

### Tasks
![Tasks](docs/screenshots/tasks.png)

### Calendar
![Calendar](docs/screenshots/calendar.png)

### Courses
![Courses](docs/screenshots/courses.png)

### Study sessions
![Study sessions](docs/screenshots/study-sessions.png)

### Google Classroom sync
![Google Classroom sync](docs/screenshots/sync-gcr.png)

### Profile
![Profile](docs/screenshots/profile.png)

### Sign in and sign up
![Sign in](docs/screenshots/login.png)
![Sign up](docs/screenshots/signup.png)

## Getting started

You need Node.js and MongoDB.

1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`, then fill in the values.
2. Start the backend: `cd backend && npm install && npm run dev`
3. In a second terminal, start the frontend: `cd frontend && npm install && npm run dev`
4. Open http://localhost:5173

## Tests

Run `npm test` in `backend/` and in `frontend/`. The tests need `mongod` installed; Google, Gemini and email are faked.

## Tech stack

React, Vite and Tailwind CSS on the frontend; Express and MongoDB on the backend.
