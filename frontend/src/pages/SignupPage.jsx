import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, ArrowLeft, ArrowRight, CheckCircle2, Sun, Moon } from 'lucide-react'
import { useTheme } from '@/context/ThemeContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Prism from '@/components/ui/prism/Prism'

export default function SignupPage() {
  const navigate = useNavigate()
  const { isDark, setIsDark } = useTheme()
  const [step, setStep] = useState(1) // 1: Details, 2: OTP
  const [otp, setOtp] = useState(['', '', '', '', '', ''])
  const inputRefs = useRef([])

  const handleOtpChange = (index, value) => {
    if (!/^\d*$/.test(value)) return // Only allow numbers

    const newOtp = [...otp]
    newOtp[index] = value.slice(-1) // Take the latest character
    setOtp(newOtp)

    // Auto-advance
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index, e) => {
    // Move back on backspace if current field is empty
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus()
    }
  }

  const handleDetailsSubmit = (e) => {
    e.preventDefault()
    setStep(2) // Move to OTP step
  }

  const handleOtpSubmit = (e) => {
    e.preventDefault()
    // Mock OTP verification -> redirect to home
    navigate('/home')
  }

  return (
    <div className="relative flex min-h-screen grid-cols-2 flex-col md:grid bg-background text-foreground">

      {/* ── Top Right Controls ────────────────────────────────────────── */}
      <div className="absolute right-4 top-4 z-50 md:right-8 md:top-8 flex items-center gap-4">
        <button
          onClick={() => setIsDark(!isDark)}
          className="h-9 w-9 flex items-center justify-center rounded-full bg-secondary/20 hover:bg-secondary/40 transition-colors"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? <Sun className="w-4 h-4 text-foreground" /> : <Moon className="w-4 h-4 text-foreground" />}
        </button>
        <Link
          to="/login"
          className="text-sm font-medium hover:text-secondary hover:underline transition-colors"
        >
          Log in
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

        <div className="relative z-20 mt-auto space-y-6">
          <h2 className="text-3xl font-semibold tracking-tight">
            Start organizing your academic life.
          </h2>
          <div className="flex items-center space-x-3 text-primary">
            <CheckCircle2 className="h-5 w-5 text-secondary" />
            <span>Sync with Google Classroom</span>
          </div>
          <div className="flex items-center space-x-3 text-primary">
            <CheckCircle2 className="h-5 w-5 text-secondary" />
            <span>Visualize your deadlines</span>
          </div>
          <div className="flex items-center space-x-3 text-primary">
            <CheckCircle2 className="h-5 w-5 text-secondary" />
            <span>Never miss an assignment</span>
          </div>
        </div>
      </div>

      {/* ── Right Panel (Form) ────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[350px]">

          {step === 1 ? (
            <>
              <div className="flex flex-col space-y-2 text-center">
                <h1 className="text-2xl font-semibold tracking-tight">
                  Create an account
                </h1>
                <p className="text-sm text-muted-foreground">
                  Enter your details to get started
                </p>
              </div>

              <form onSubmit={handleDetailsSubmit} className="space-y-4">
                <div className="space-y-2">
                  <Input id="name" type="text" placeholder="Full Name" required />
                </div>
                <div className="space-y-2">
                  <Input id="email" type="email" placeholder="name@example.com" required />
                </div>
                <div className="space-y-2">
                  <Input id="password" type="password" placeholder="Password" required />
                </div>

                <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90 mt-2">
                  Continue
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </form>
            </>
          ) : (
            <>
              <div className="flex flex-col space-y-2 text-center relative">
                <Button
                  variant="ghost"
                  className="w-12 h-8 absolute left-0 top-0 text-muted-foreground px-0"
                  onClick={() => setStep(1)}
                  type="button"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Button>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Verify your email
                </h1>
                <p className="text-sm text-muted-foreground">
                  We sent a 6-digit code to your email address.
                </p>
              </div>

              <form onSubmit={handleOtpSubmit} className="space-y-6 pt-4">
                <div className="flex justify-between gap-2">
                  {[...Array(6)].map((_, i) => (
                    <Input
                      key={i}
                      type="text"
                      maxLength="1"
                      className="w-10 h-10 sm:w-12 sm:h-12 text-center text-lg bg-transparent"
                      required
                      value={otp[i]}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      ref={(el) => (inputRefs.current[i] = el)}
                    />
                  ))}
                </div>

                <Button type="submit" className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                  Verify & Create Account
                </Button>
              </form>
            </>
          )}

          <p className="px-8 text-center text-sm text-muted-foreground mt-8">
            Already have an account?{' '}
            <Link to="/login" className="underline underline-offset-4 hover:text-primary">
              Log in
            </Link>
          </p>

        </div>
      </div>


    </div>
  )
}
