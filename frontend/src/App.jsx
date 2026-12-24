import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/AuthContext'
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
import StudySessionPage from './pages/StudySessionPage'
import { Loader2 } from 'lucide-react'
import './index.css'

// Redirect to /login if not authenticated
function PrivateRoute({ children }) {
  const { user } = useAuth()
  return user ? children : <Navigate to="/login" replace />
}

// Redirect to /dashboard if already logged in
function PublicRoute({ children }) {
  const { user } = useAuth()
  return user ? <Navigate to="/dashboard" replace /> : children
}

function App() {
  const { bootstrapping } = useAuth()

  // While verifying stored JWT, show a neutral full-page spinner
  if (bootstrapping) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary opacity-60" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors duration-300">
      <Routes>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        <Route path="/login"  element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/signup" element={<PublicRoute><SignupPage /></PublicRoute>} />
        <Route path="/home"   element={<PrivateRoute><HomePage /></PrivateRoute>} />

        {/* Protected layout routes */}
        <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/calendar"  element={<CalendarPage />} />
          <Route path="/courses"   element={<CoursesPage />} />
          <Route path="/tasks"     element={<TasksPage />} />
          <Route path="/sync-gcr"       element={<SyncGCRPage />} />
          <Route path="/study-sessions" element={<StudySessionPage />} />
          <Route path="/profile"        element={<ProfilePage />} />
        </Route>
      </Routes>
    </div>
  )
}

export default App

