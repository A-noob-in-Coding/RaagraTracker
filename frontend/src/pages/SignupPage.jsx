import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookOpen, CheckCircle2, Sun, Moon, Mail, ArrowLeft, RefreshCw } from 'lucide-react'
import { useGoogleLogin } from '@react-oauth/google'
import { useTheme } from '@/context/ThemeContext'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import Prism from '@/components/ui/prism/Prism'
import api from '@/lib/api'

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

// ── Step indicators ──────────────────────────────────────────────────────────
function StepDots({ step }) {
  return (
    <div className="flex items-center justify-center gap-2 mb-6">
      {[1, 2, 3].map((s) => (
        <span
          key={s}
          className={`h-2 rounded-full transition-all duration-300 ${
            s < step
              ? 'w-4 bg-secondary'
              : s === step
              ? 'w-6 bg-secondary'
              : 'w-2 bg-secondary/25'
          }`}
        />
      ))}
    </div>
  )
}

// ── OTP digit input ──────────────────────────────────────────────────────────
function OtpInput({ value, onChange }) {
  const inputsRef = useRef([])

  const handleChange = (e, idx) => {
    const digit = e.target.value.replace(/\D/, '').slice(-1)
    const arr = value.split('')
    arr[idx] = digit
    const next = arr.join('')
    onChange(next)
    if (digit && idx < 3) {
      inputsRef.current[idx + 1]?.focus()
    }
  }

  const handleKeyDown = (e, idx) => {
    if (e.key === 'Backspace') {
      if (!value[idx] && idx > 0) {
        inputsRef.current[idx - 1]?.focus()
        const arr = value.split('')
        arr[idx - 1] = ''
        onChange(arr.join(''))
        e.preventDefault()
      }
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      inputsRef.current[idx - 1]?.focus()
    } else if (e.key === 'ArrowRight' && idx < 3) {
      inputsRef.current[idx + 1]?.focus()
    }
  }

  const handlePaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 4)
    if (pasted) {
      onChange(pasted.padEnd(4, '').slice(0, 4))
      inputsRef.current[Math.min(pasted.length, 3)]?.focus()
      e.preventDefault()
    }
  }

  return (
    <div className="flex justify-center gap-3 my-2" onPaste={handlePaste} id="otp-digit-group">
      {[0, 1, 2, 3].map((idx) => (
        <input
          key={idx}
          id={`otp-digit-${idx}`}
          ref={(el) => (inputsRef.current[idx] = el)}
          type="text"
          inputMode="numeric"
          maxLength={1}
          value={value[idx] || ''}
          onChange={(e) => handleChange(e, idx)}
          onKeyDown={(e) => handleKeyDown(e, idx)}
          className="
            w-14 h-16 text-center text-2xl font-bold rounded-xl border-2 outline-none
            bg-secondary/10 border-secondary/30
            text-foreground caret-secondary
            focus:border-secondary focus:bg-secondary/15
            transition-all duration-200
          "
        />
      ))}
    </div>
  )
}

// ── Main component ───────────────────────────────────────────────────────────
export default function SignupPage() {
  const navigate = useNavigate()
  const { isDark, setIsDark } = useTheme()
  const { register, sendOtp, verifyOtp, connectGcr } = useAuth()

  // step: 1 = fill details, 2 = enter OTP, 3 = creating account (transient)
  const [step, setStep] = useState(1)

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [otp, setOtp] = useState('')

  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [sending, setSending] = useState(false)
  const [verifying, setVerifying] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [cooldown, setCooldown] = useState(0)   // seconds remaining before resend allowed

  // ── Google sign-up (implicit flow) ─────────────────────────────────────────
  const handleGoogleSignup = useGoogleLogin({
    flow: 'implicit',
    scope: [
      'email',
      'profile',
      'https://www.googleapis.com/auth/classroom.courses.readonly',
      'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
    ].join(' '),
    onSuccess: async (tokenResponse) => {
      setError(''); setInfo('')
      setGoogleLoading(true)
      try {
        const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
        })
        const userInfo = await userInfoRes.json()
        const { data } = await api.post('/auth/google-token', {
          access_token: tokenResponse.access_token,
          googleId: userInfo.sub,
          email: userInfo.email,
          name: userInfo.name,
          avatar: userInfo.picture,
        })
        localStorage.setItem('token', data.token)
        localStorage.setItem('user', JSON.stringify(data.user))
        try { await connectGcr(tokenResponse.access_token) } catch (_) { /* ignore */ }
        navigate('/dashboard')
      } catch (err) {
        setError(err.response?.data?.message || err.message || 'Google sign-up failed. Please try again.')
      } finally {
        setGoogleLoading(false)
      }
    },
    onError: (errResp) => {
      if (errResp.error !== 'access_denied') {
        setError(errResp.error_description || 'Google sign-in failed.')
      }
    },
  })

  // ── Step 1: validate & send OTP ────────────────────────────────────────────
  const handleRequestOtp = async (e) => {
    e.preventDefault()
    setError(''); setInfo('')
    if (password.length < 6) { setError('Password must be at least 6 characters.'); return }

    setSending(true)
    try {
      await sendOtp(email, name.split(' ')[0])
      setStep(2)
      setInfo('A 4-digit code was sent to your inbox.')
      startCooldown()
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Could not send OTP. Try again.')
    } finally {
      setSending(false)
    }
  }

  // ── Step 2: verify OTP then register ───────────────────────────────────────
  const handleVerify = async (e) => {
    e.preventDefault()
    if (otp.length < 4) { setError('Please enter all 4 digits.'); return }
    setError(''); setInfo('')
    setVerifying(true)
    try {
      await verifyOtp(email, otp)
      // OTP verified → create account
      setStep(3)
      await register(name, email, password)
      navigate('/dashboard')
    } catch (err) {
      setStep(2)
      setError(err.response?.data?.message || err.message || 'OTP verification failed.')
    } finally {
      setVerifying(false)
    }
  }

  // ── Resend OTP with cooldown ────────────────────────────────────────────────
  const startCooldown = () => {
    setCooldown(60)
    const id = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) { clearInterval(id); return 0 }
        return prev - 1
      })
    }, 1000)
  }

  const handleResend = async () => {
    if (cooldown > 0) return
    setSending(true); setError(''); setInfo('')
    try {
      await sendOtp(email, name.split(' ')[0])
      setInfo('A new code was sent to your inbox.')
      setOtp('')
      startCooldown()
    } catch (err) {
      setError(err.response?.data?.message || 'Could not resend OTP.')
    } finally {
      setSending(false)
    }
  }

  // ── Left panel features ─────────────────────────────────────────────────────
  const features = ['Sync with Google Classroom', 'Visualize your deadlines', 'Never miss an assignment']

  return (
    <div className="relative flex min-h-screen grid-cols-2 flex-col md:grid bg-background text-foreground">

      {/* Top-right controls */}
      <div className="absolute right-4 top-4 z-50 md:right-8 md:top-8 flex items-center gap-4">
        <button
          onClick={() => setIsDark(!isDark)}
          className="h-9 w-9 flex items-center justify-center rounded-full bg-secondary/20 hover:bg-secondary/40 transition-colors"
          id="theme-toggle-btn"
        >
          {isDark ? <Sun className="w-4 h-4 text-foreground" /> : <Moon className="w-4 h-4 text-foreground" />}
        </button>
        <Link to="/login" className="text-sm font-medium hover:text-secondary hover:underline transition-colors">Log in</Link>
      </div>

      {/* ── Left Panel ── */}
      <div className="relative hidden flex-col bg-background/50 p-10 text-foreground md:flex overflow-hidden">
        <div className="absolute inset-0 z-0 opacity-80" style={{ pointerEvents: 'none' }}>
          <Prism animationType="rotate" timeScale={0.5} height={3.5} baseWidth={5.5} scale={3.6} hueShift={0} colorFrequency={1} noise={0} glow={1} />
        </div>
        <div className="absolute inset-0 bg-background/20 z-10" />
        <div className="relative z-20 flex items-center text-lg font-medium tracking-tight">
          <BookOpen className="mr-2 h-6 w-6 text-secondary drop-shadow-md" />
          <span className="drop-shadow-md">Raagra Tracker</span>
        </div>
        <div className="relative z-20 mt-auto space-y-6">
          <h2 className="text-3xl font-semibold tracking-tight">Start organizing your academic life.</h2>
          {features.map((t) => (
            <div key={t} className="flex items-center space-x-3 text-primary">
              <CheckCircle2 className="h-5 w-5 text-secondary" />
              <span>{t}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── Right Panel ── */}
      <div className="flex flex-1 flex-col items-center justify-center p-4 sm:p-8 lg:p-12">
        <div className="mx-auto flex w-full flex-col justify-center space-y-6 sm:w-[360px]">

          <StepDots step={step} />

          {/* ── STEP 1: Details ── */}
          {step === 1 && (
            <>
              <div className="flex flex-col space-y-2 text-center">
                <h1 className="text-2xl font-semibold tracking-tight">Create an account</h1>
                <p className="text-sm text-muted-foreground">Enter your details to get started</p>
              </div>

              {error && (
                <div id="signup-error" className="rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive">
                  {error}
                </div>
              )}

              {/* Google sign-up */}
              <button
                id="google-signup-btn"
                type="button"
                onClick={() => handleGoogleSignup()}
                disabled={googleLoading || sending}
                className="
                  w-full flex items-center justify-center gap-3 px-4 py-2.5 rounded-lg border
                  border-border bg-background hover:bg-secondary/10
                  text-sm font-medium text-foreground
                  transition-all duration-200 shadow-sm hover:shadow
                  disabled:opacity-50 disabled:cursor-not-allowed
                "
              >
                <GoogleIcon />
                {googleLoading ? 'Signing up with Google…' : 'Continue with Google'}
              </button>

              {/* Divider */}
              <div className="relative flex items-center gap-3">
                <div className="flex-1 h-px bg-border" />
                <span className="text-xs text-muted-foreground shrink-0">or sign up with email</span>
                <div className="flex-1 h-px bg-border" />
              </div>

              <form onSubmit={handleRequestOtp} className="space-y-4" id="signup-details-form">
                <Input id="signup-name" placeholder="Full Name" required value={name} onChange={(e) => setName(e.target.value)} />
                <Input id="signup-email" type="email" placeholder="name@example.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
                <Input id="signup-password" type="password" placeholder="Password (min 6 characters)" required value={password} onChange={(e) => setPassword(e.target.value)} />
                <Button
                  id="send-otp-btn"
                  type="submit"
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90 mt-2"
                  disabled={sending}
                >
                  {sending
                    ? <span className="flex items-center gap-2"><Mail className="w-4 h-4 animate-pulse" />Sending code…</span>
                    : <span className="flex items-center gap-2"><Mail className="w-4 h-4" />Continue with email</span>
                  }
                </Button>
              </form>

              <p className="px-8 text-center text-sm text-muted-foreground">
                Already have an account?{' '}
                <Link to="/login" className="underline underline-offset-4 hover:text-primary">Log in</Link>
              </p>
            </>
          )}

          {/* ── STEP 2: Enter OTP ── */}
          {step === 2 && (
            <>
              <div className="flex flex-col space-y-2 text-center">
                <div className="mx-auto mb-1 flex h-12 w-12 items-center justify-center rounded-full bg-secondary/15">
                  <Mail className="h-6 w-6 text-secondary" />
                </div>
                <h1 className="text-2xl font-semibold tracking-tight">Check your inbox</h1>
                <p className="text-sm text-muted-foreground">
                  We sent a 4-digit code to<br />
                  <span className="font-medium text-foreground">{email}</span>
                </p>
              </div>

              {error && (
                <div id="otp-error" className="rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive text-center">
                  {error}
                </div>
              )}
              {info && !error && (
                <div className="rounded-md bg-secondary/10 border border-secondary/30 px-4 py-3 text-sm text-secondary text-center">
                  {info}
                </div>
              )}

              <form onSubmit={handleVerify} className="space-y-4" id="otp-verify-form">
                <OtpInput value={otp} onChange={(v) => { setOtp(v); setError('') }} />

                <Button
                  id="verify-otp-btn"
                  type="submit"
                  className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                  disabled={verifying || otp.length < 4}
                >
                  {verifying ? 'Verifying…' : 'Verify & Create Account'}
                </Button>
              </form>

              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <button
                  id="back-to-details-btn"
                  type="button"
                  onClick={() => { setStep(1); setOtp(''); setError(''); setInfo('') }}
                  className="flex items-center gap-1 hover:text-foreground transition-colors"
                >
                  <ArrowLeft className="w-3 h-3" /> Back
                </button>

                <button
                  id="resend-otp-btn"
                  type="button"
                  onClick={handleResend}
                  disabled={cooldown > 0 || sending}
                  className="flex items-center gap-1 hover:text-foreground transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <RefreshCw className={`w-3 h-3 ${sending ? 'animate-spin' : ''}`} />
                  {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
                </button>
              </div>
            </>
          )}

          {/* ── STEP 3: Creating account spinner ── */}
          {step === 3 && (
            <div className="flex flex-col items-center gap-4 py-8">
              <div className="h-10 w-10 rounded-full border-4 border-secondary border-t-transparent animate-spin" />
              <p className="text-sm text-muted-foreground">Creating your account…</p>
            </div>
          )}

        </div>
      </div>
    </div>
  )
}
