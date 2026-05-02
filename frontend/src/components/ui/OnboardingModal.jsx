import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard,
  Calendar,
  BookOpen,
  RefreshCw,
  ArrowRight,
  ArrowLeft,
  X,
  Sparkles,
} from 'lucide-react';

//  Hook 
export function useOnboarding() {
  const [open, setOpen] = useState(() => {
    return !localStorage.getItem('raagra_onboarding_done');
  });

  const dismiss = () => {
    localStorage.setItem('raagra_onboarding_done', '1');
    setOpen(false);
  };

  const reopen = () => setOpen(true);

  return { open, dismiss, reopen };
}

//  Steps data 
const steps = [
  {
    id: 'welcome',
    icon: Sparkles,
    iconBg: 'from-rose-400/30 to-pink-500/20',
    iconColor: 'text-rose-400',
    title: 'Welcome to Raagra Tracker!',
    subtitle: 'Your smart academic companion',
    description:
      'Raagra Tracker helps you stay on top of your studies! Track courses, manage tasks, view deadlines on a calendar, and sync with Google Classroom — all in one place.',
  },
  {
    id: 'dashboard',
    icon: LayoutDashboard,
    iconBg: 'from-blue-400/30 to-indigo-500/20',
    iconColor: 'text-blue-400',
    title: 'Your Personal Dashboard',
    subtitle: 'Your study stats at a glance',
    description:
      'The Dashboard gives you an instant snapshot of your progress; pending & completed tasks, overdue work, completion rate, and upcoming deadlines, all summarised in beautiful cards.',
  },
  {
    id: 'courses-tasks',
    icon: BookOpen,
    iconBg: 'from-amber-400/30 to-orange-500/20',
    iconColor: 'text-amber-400',
    title: 'Courses & Tasks',
    subtitle: 'Stay organised, never miss a deadline',
    description:
      'Add your courses and create tasks linked to them. Set priorities, deadlines, and track their state (To-Do → In Progress → Done). Filter & search to focus on what matters most.',
  },
  {
    id: 'calendar',
    icon: Calendar,
    iconBg: 'from-emerald-400/30 to-teal-500/20',
    iconColor: 'text-emerald-400',
    title: 'Calendar View',
    subtitle: 'See everything on a timeline',
    description:
      'Switch between monthly and weekly views to see all your task deadlines laid out visually. Click any task to view its full details without leaving the calendar.',
  },
  {
    id: 'sync',
    icon: RefreshCw,
    iconBg: 'from-purple-400/30 to-violet-500/20',
    iconColor: 'text-purple-400',
    title: 'Sync with Google Classroom',
    subtitle: 'One-click import from GCR',
    description:
      'Connect your Google Classroom account and import your courses and assignments automatically. Keep everything in sync so you never manually re-enter data from class.',
  },
];

//  Animations 
const backdropVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

const cardVariants = {
  hidden: { opacity: 0, scale: 0.92, y: 24 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', duration: 0.5, bounce: 0.25 } },
  exit: { opacity: 0, scale: 0.94, y: -20, transition: { duration: 0.25 } },
};

const slideVariants = {
  enter: (dir) => ({ opacity: 0, x: dir > 0 ? 60 : -60 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.35, ease: [0.25, 0.46, 0.45, 0.94] } },
  exit: (dir) => ({ opacity: 0, x: dir > 0 ? -60 : 60, transition: { duration: 0.25 } }),
};

// ── Component ─────────────────────────────────────────────────────────────────
export default function OnboardingModal({ open, onDismiss }) {
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1); // 1 = forward, -1 = back

  // Reset to step 0 each time modal opens
  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  const goTo = (next) => {
    setDir(next > step ? 1 : -1);
    setStep(next);
  };

  const current = steps[step];
  const Icon = current.icon;
  const isLast = step === steps.length - 1;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="backdrop"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="hidden"
          transition={{ duration: 0.3 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)' }}
          onClick={onDismiss}
        >
          <motion.div
            key="card"
            variants={cardVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-lg rounded-2xl border border-border bg-card shadow-2xl overflow-hidden"
          >
            {/* Decorative gradient strip at top */}
            <div className={`absolute top-0 left-0 right-0 h-1 bg-gradient-to-r ${current.iconBg.replace('/30', '').replace('/20', '')}`}
              style={{ background: 'linear-gradient(90deg, var(--primary), var(--secondary))' }}
            />

            {/* Close button */}
            <button
              onClick={onDismiss}
              id="onboarding-close-btn"
              className="absolute top-4 right-4 h-8 w-8 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
              title="Skip tour"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Step content — slides in/out */}
            <div className="px-8 pt-10 pb-6 min-h-[340px] flex flex-col">
              <AnimatePresence mode="wait" custom={dir}>
                <motion.div
                  key={step}
                  custom={dir}
                  variants={slideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="flex flex-col items-center text-center gap-5 flex-1"
                >
                  {/* Icon */}
                  <div className={`w-20 h-20 rounded-2xl bg-gradient-to-br ${current.iconBg} flex items-center justify-center shadow-md`}>
                    <Icon className={`w-9 h-9 ${current.iconColor}`} />
                  </div>

                  {/* Text */}
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                      {current.subtitle}
                    </p>
                    <h2 className="text-2xl font-bold tracking-tight text-card-foreground leading-tight">
                      {current.title}
                    </h2>
                  </div>

                  <p className="text-sm text-muted-foreground leading-relaxed max-w-sm">
                    {current.description}
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* Footer */}
            <div className="px-8 pb-7 flex flex-col gap-4">
              {/* Step dots */}
              <div className="flex items-center justify-center gap-2">
                {steps.map((_, i) => (
                  <button
                    key={i}
                    id={`onboarding-dot-${i}`}
                    onClick={() => goTo(i)}
                    className={`rounded-full transition-all duration-300 ${i === step
                      ? 'w-6 h-2 bg-primary'
                      : 'w-2 h-2 bg-muted hover:bg-muted-foreground/40'
                      }`}
                    aria-label={`Go to step ${i + 1}`}
                  />
                ))}
              </div>

              {/* Navigation buttons */}
              <div className="flex items-center gap-3">
                {step > 0 ? (
                  <button
                    id="onboarding-prev-btn"
                    onClick={() => goTo(step - 1)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                ) : (
                  <button
                    onClick={onDismiss}
                    id="onboarding-skip-btn"
                    className="px-4 py-2 rounded-lg text-sm font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
                  >
                    Skip tour
                  </button>
                )}

                <motion.button
                  id={isLast ? 'onboarding-finish-btn' : 'onboarding-next-btn'}
                  whileTap={{ scale: 0.96 }}
                  onClick={isLast ? onDismiss : () => goTo(step + 1)}
                  className="ml-auto flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold bg-primary text-primary-foreground hover:opacity-90 transition-opacity shadow-sm"
                >
                  {isLast ? (
                    <>
                      Get Started
                      <Sparkles className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      Next
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </motion.button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
