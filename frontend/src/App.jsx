import { Routes, Route, Navigate } from 'react-router-dom'
import LoginPage from './pages/LoginPage'
import SignupPage from './pages/SignupPage'
import HomePage from './pages/HomePage'
import Layout from './components/layout/Layout'
import DashboardPage from './pages/DashboardPage'
import CalendarPage from './pages/CalendarPage'
import CoursesPage from './pages/CoursesPage'
import TasksPage from './pages/TasksPage'
import SyncGCRPage from './pages/SyncGCRPage'
import ProfilePage from './pages/ProfilePage'
import './index.css'

function App() {
  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        {/* Placeholder for old home if needed */}
        <Route path="/home" element={<HomePage />} />
        
        {/* Protected layout routes */}
        <Route element={<Layout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/calendar" element={<CalendarPage />} />
          <Route path="/courses" element={<CoursesPage />} />
          <Route path="/tasks" element={<TasksPage />} />
          <Route path="/sync-gcr" element={<SyncGCRPage />} />
          <Route path="/profile" element={<ProfilePage />} />
        </Route>
      </Routes>
    </div>
  )
}

export default App
