import { useState, memo, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, Sun, Moon } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { useGoogleLogin } from '@react-oauth/google'
import { useTheme } from '@/context/ThemeContext'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Prism from '@/components/ui/prism/Prism'
import { logger } from '@/lib/logger'

// ── Extracted + memoised so it NEVER re-renders when LoginPage state changes.
const LeftPanel = memo(function LeftPanel() {
  return (
    <div className="relative hidden flex-col bg-background/50 p-10 text-foreground md:flex overflow-hidden">
      <div className="absolute inset-0 z-0 opacity-80" style={{ pointerEvents: 'none' }}>
        <Prism animationType="rotate" timeScale={0.5} height={3.5} baseWidth={5.5} scale={3.6} hueShift={0} colorFrequency={1} noise={0} glow={1} />
      </div>
      <div className="absolute inset-0 bg-background/20 z-10" />
      <div className="relative z-20 flex items-center text-lg font-medium tracking-tight">
        <BookOpen className="mr-2 h-6 w-6 text-secondary drop-shadow-md" />
        <span className="drop-shadow-md">Raagra Tracker</span>
      </div>
      <div className="relative z-20 mt-auto">
        <blockquote className="space-y-2 drop-shadow-md">
          <p className="text-lg">"This platform has completely transformed how I manage my studies. No more missed deadlines!"</p>
          <footer className="text-sm text-muted-foreground">Abd Ur Rehman, SE Student</footer>
        </blockquote>
      </div>
    </div>
  )
})

// ── Google logo SVG ──────────────────────────────────────────────────────────
function GoogleIcon() {
  return (
    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>
  )
}

export default function LoginPage() {
  const navigate = useNavigate()
  const { isDark, setIsDark } = useTheme()
  const { user, login, googleLoginWithToken, connectGcr } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)

  // Navigate as soon as the user state is committed — avoids the race
  // condition where navigate() fires before setUser() is reflected.
  useEffect(() => {
    logger.info('LoginPage: user state changed', { user: user ? user.email : null })
    if (user) {
      logger.info('LoginPage: user is set, navigating to /dashboard')
      navigate('/dashboard', { replace: true })
    }
  }, [user, navigate])

  // ── Email / password login ───────────────────────────────────────────────
  const handleLogin = async (e) => {
    e.preventDefault()
    setError('')
    setIsSubmitting(true)
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch (err) {
      setError(err.message)
    } finally {
      setIsSubmitting(false)
    }
  }

  // ── Google OAuth (implicit flow) ─────────────────────────────────────────
  // useGoogleLogin opens a Google popup. On success it gives us an access_token.
  // We forward the token + fetched profile to our backend which find-or-creates
  // the user and returns an app JWT.
  const handleGoogleLogin = useGoogleLogin({
    flow: 'implicit',
    scope: [
      'email',
      'profile',
      'https://www.googleapis.com/auth/classroom.courses.readonly',
      'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
      'https://www.googleapis.com/auth/classroom.announcements.readonly',
    ].join(' '),

    onSuccess: async (tokenResponse) => {
      logger.info('LoginPage onSuccess: Google popup returned token', { hasToken: !!tokenResponse.access_token })
      setError('')
      setIsGoogleLoading(true)
      try {
        // 1. Fetch Google user profile
        logger.info('LoginPage onSuccess: fetching userinfo from Google')
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        })
        logger.info('LoginPage onSuccess: userinfo response', { status: userInfoRes.status })
        if (!userInfoRes.ok) throw new Error('Failed to fetch Google user info.')
        const userInfo = await userInfoRes.json()
        logger.info('LoginPage onSuccess: got userinfo', { email: userInfo.email, sub: userInfo.sub })

        // 2. Sign in / register on backend
        logger.info('LoginPage onSuccess: calling googleLoginWithToken')
        await googleLoginWithToken({
          access_token: tokenResponse.access_token,
          googleId: userInfo.sub,
          email: userInfo.email,
          name: userInfo.name,
          avatar: userInfo.picture,
        })
        logger.info('LoginPage onSuccess: googleLoginWithToken resolved')

        // 3. GCR token in background
        connectGcr(tokenResponse.access_token).catch((e) =>
          logger.warn('LoginPage onSuccess: connectGcr failed (non-fatal)', { error: e.message })
        )

        // Navigation handled by useEffect watching user state.
      } catch (err) {
        const msg = err.response?.data?.message || err.message || 'Google sign-in failed. Please try again.'
        logger.error('LoginPage onSuccess: caught error', { message: msg, status: err.response?.status })
        setError(msg)
      } finally {
        setIsGoogleLoading(false)
      }
    },

    onError: (errResp) => {
      const msg = errResp?.error_description || errResp?.error || 'Google sign-in failed.'
      logger.error('LoginPage onError: Google OAuth error', { error: errResp?.error, description: errResp?.error_description })
      setError(msg)
    },
  })

  return (
    <div className="relative flex min-h-screen grid-cols-2 flex-col md:grid bg-background text-foreground">
      <div className="absolute right-4 top-4 z-50 md:right-8 md:top-8 flex items-center gap-4">
        <button
          onClick={() => setIsDark(!isDark)}
          className="h-9 w-9 flex items-center justify-center rounded-full bg-secondary/20 hover:bg-secondary/40 transition-colors"
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <Link to="/signup" className="text-sm font-medium hover:text-secondary hover:underline transition-colors">
          Sign Up
        </Link>
      </div>

      {/* Left Panel — memoised, never re-renders */}
      <LeftPanel />

      {/* Right Panel */}
      <div className="flex flex-1 flex-col items-center justify-center p-8 lg:p-12">
        <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">
          <div className="flex flex-col space-y-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
            <p className="text-sm text-muted-foreground">Sign in to your account</p>
          </div>

          {/* Fixed-height error slot — no layout shift */}
          <div className="min-h-[44px] flex items-start">
            <AnimatePresence mode="wait">
              {error && (
                <motion.div
                  key="login-error"
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                  className="w-full rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ── Google sign-in button ── */}
          <button
            id="google-signin-btn"
            type="button"
            onClick={() => handleGoogleLogin()}
            disabled={isGoogleLoading || isSubmitting}
            className="
              w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg border
              border-border bg-background hover:bg-secondary/10
              text-sm font-medium text-foreground
              transition-all duration-200 shadow-sm hover:shadow
              disabled:opacity-50 disabled:cursor-not-allowed
            "
          >
            <GoogleIcon />
            {isGoogleLoading ? 'Signing in with Google…' : 'Continue with Google'}
          </button>

          {/* Divider */}
          <div className="relative flex items-center gap-3">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground shrink-0">or continue with email</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* Email / Password form */}
          <form onSubmit={handleLogin} className="space-y-4">
            <Input
              type="email" placeholder="name@example.com" required
              value={email} onChange={e => setEmail(e.target.value)}
              className="bg-transparent"
            />
            <Input
              type="password" placeholder="Password" required
              value={password} onChange={e => setPassword(e.target.value)}
              className="bg-transparent"
            />
            <Button type="submit" className="w-full" disabled={isSubmitting || isGoogleLoading}>
              {isSubmitting ? 'Signing in…' : 'Sign In'}
            </Button>
          </form>

          <p className="text-center text-sm text-muted-foreground">
            Don't have an account?{' '}
            <Link to="/signup" className="underline underline-offset-4 hover:text-primary">Sign up</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
