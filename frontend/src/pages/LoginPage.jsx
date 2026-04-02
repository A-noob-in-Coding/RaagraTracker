import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, ArrowRight, Sun, Moon } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Prism from '@/components/ui/prism/Prism'

export default function LoginPage() {
  const navigate = useNavigate()
  const { isDark, setIsDark } = useTheme()

  const handleLogin = (e) => {
    e.preventDefault()
    // Mock login -> redirect to home
    navigate('/dashboard')
  }

  return (
    <div className="relative flex min-h-screen grid-cols-2 flex-col md:grid bg-background text-foreground">

      {/* ── Top Right Controls ────────── */}
      <div className="absolute right-4 top-4 z-50 md:right-8 md:top-8 flex items-center gap-4">
        <button
          onClick={() => setIsDark(!isDark)}
          className="h-9 w-9 flex items-center justify-center rounded-full bg-secondary/20 hover:bg-secondary/40 transition-colors"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
        <Link
          to="/signup"
          className="text-sm font-medium hover:text-secondary hover:underline transition-colors"
        >
          Sign Up
        </Link>
      </div>

      {/* ── Left Panel (Brand/Visual) ─────────────────────────────────── */}
      <div className="relative hidden flex-col bg-background/50 p-10 text-foreground md:flex overflow-hidden">
        {/* Prism Animated Background */}
        <div className="absolute inset-0 z-0 opacity-80" style={{ pointerEvents: 'none' }}>
          <Prism
            animationType="rotate"
            timeScale={0.5}
            height={3.5}
            baseWidth={5.5}
            scale={3.6}
            hueShift={0}
            colorFrequency={1}
            noise={0}
            glow={1}
          />
        </div>
        <div className="absolute inset-0 bg-background/20 z-10" />

        <div className="relative z-20 flex items-center text-lg font-medium tracking-tight">
          <BookOpen className="mr-2 h-6 w-6 text-secondary drop-shadow-md" />
          <span className="drop-shadow-md">Raagra Tracker</span>
        </div>

        <div className="relative z-20 mt-auto">
          <blockquote className="space-y-2 drop-shadow-md">
            <p className="text-lg">
              "This platform has completely transformed how I manage my studies. No more missed deadlines and perfectly organized study sessions!"
            </p>
            <footer className="text-sm text-muted-foreground">Abd Ur Rehman, SE Student</footer>
          </blockquote>
        </div>
      </div>

      {/* ── Right Panel (Form) ────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col items-center justify-center p-8 lg:p-12">
        <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">

          <div className="flex flex-col space-y-2 text-center">
            <h1 className="text-2xl font-semibold tracking-tight">
              Welcome back
            </h1>
            <p className="text-sm text-muted-foreground">
              Enter your email below to log into your account
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <Input
                id="email"
                type="email"
                placeholder="name@example.com"
                required
                className="bg-transparent"
              />
            </div>
            <div className="space-y-2">
              <Input
                id="password"
                type="password"
                placeholder="Password"
                required
                className="bg-transparent"
              />
            </div>
            <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
              Sign In with Email
            </Button>
          </form>

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>

          <Button variant="outline" type="button" className="w-full">
            <svg
              className="mr-2 h-4 w-4"
              role="img"
              viewBox="0 0 24 24"
              version="1.1"
              xmlns="http://www.w3.org/2000/svg"
            >
              <title>Google</title>
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Google
          </Button>

          <p className="px-8 text-center text-sm text-muted-foreground">
            By clicking continue, you agree to our{' '}
            <Link to="#" className="underline underline-offset-4 hover:text-primary">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="#" className="underline underline-offset-4 hover:text-primary">
              Privacy Policy
            </Link>.
          </p>

        </div>
      </div>

    </div>
  )
}
