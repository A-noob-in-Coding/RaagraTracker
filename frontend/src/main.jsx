import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import { TaskProvider } from './context/TaskContext'
import { NotificationProvider } from './context/NotificationContext'
import { StudySessionProvider } from './context/StudySessionContext'
import './index.css'
import App from './App.jsx'
import { GoogleOAuthProvider } from '@react-oauth/google';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <ThemeProvider>
        <AuthProvider>
          <TaskProvider>
            <StudySessionProvider>
              <NotificationProvider>
                <App />
              </NotificationProvider>
            </StudySessionProvider>
          </TaskProvider>
        </AuthProvider>
      </ThemeProvider>
    </GoogleOAuthProvider>
  </BrowserRouter>,
)
