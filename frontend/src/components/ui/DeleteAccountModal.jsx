import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X, Loader2 } from 'lucide-react';

const KEYWORD = 'CONFIRM';

const backdropVariants = {
  hidden:  { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.25 } },
  exit:    { opacity: 0, transition: { duration: 0.2 } },
};

const cardVariants = {
  hidden:  { opacity: 0, scale: 0.9, y: 30 },
  visible: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', duration: 0.45, bounce: 0.2 } },
  exit:    { opacity: 0, scale: 0.95, y: -20, transition: { duration: 0.2 } },
  shake: {
    x: [0, -10, 10, -8, 8, -4, 4, 0],
    transition: { duration: 0.45 },
  },
};

export default function DeleteAccountModal({ open, onClose, onConfirm }) {
  const [value, setValue]   = useState('');
  const [shaking, setShaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState('');
  const inputRef = useRef(null);

  // Focus & reset each time it opens
  useEffect(() => {
    if (open) {
      setValue('');
      setApiError('');
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  const isMatch = value === KEYWORD;

  const handleDelete = async () => {
    if (!isMatch) {
      setShaking(true);
      setTimeout(() => setShaking(false), 500);
      return;
    }
    setLoading(true);
    setApiError('');
    try {
      await onConfirm();
      // Parent (ProfilePage) will navigate away after this resolves
    } catch (err) {
      setApiError(err.response?.data?.message || 'Deletion failed. Please try again.');
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="delete-backdrop"
          variants={backdropVariants}
          initial="hidden"
          animate="visible"
          exit="exit"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(6px)' }}
          onClick={() => !loading && onClose()}
        >
          <motion.div
            key="delete-card"
            variants={cardVariants}
            initial="hidden"
            animate={shaking ? 'shake' : 'visible'}
            exit="exit"
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-2xl border border-destructive/30 bg-card shadow-2xl overflow-hidden"
          >
            {/* Red top strip */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-destructive" />

            {/* Close */}
            {!loading && (
              <button
                id="delete-modal-close-btn"
                onClick={onClose}
                className="absolute top-4 right-4 h-8 w-8 flex items-center justify-center rounded-full text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}

            <div className="px-7 pt-9 pb-7 flex flex-col gap-5">
              {/* Icon + headline */}
              <div className="flex flex-col items-center text-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-destructive/10 flex items-center justify-center">
                  <AlertTriangle className="w-8 h-8 text-destructive" />
                </div>
                <div>
                  <h2 className="text-xl font-bold tracking-tight text-card-foreground">
                    Delete your account?
                  </h2>
                  <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">
                    This will permanently erase <span className="font-semibold text-foreground">all your courses, tasks,
                    and personal data</span>. This action is <span className="text-destructive font-semibold">irreversible</span>.
                  </p>
                </div>
              </div>

              {/* What gets deleted */}
              <ul className="rounded-xl border border-border bg-muted/30 px-4 py-3 space-y-1.5 text-sm text-muted-foreground list-disc list-inside">
                <li>All your <span className="text-foreground font-medium">courses</span></li>
                <li>All your <span className="text-foreground font-medium">tasks</span> and deadlines</li>
                <li>Your <span className="text-foreground font-medium">account</span> and login credentials</li>
              </ul>

              {/* CONFIRM input */}
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-foreground" htmlFor="delete-confirm-input">
                  Type <span className="font-mono font-bold text-destructive">{KEYWORD}</span> to continue
                </label>
                <input
                  ref={inputRef}
                  id="delete-confirm-input"
                  type="text"
                  value={value}
                  onChange={(e) => { setValue(e.target.value); setApiError(''); }}
                  onKeyDown={(e) => e.key === 'Enter' && handleDelete()}
                  disabled={loading}
                  placeholder="Type CONFIRM here"
                  autoComplete="off"
                  className={`w-full px-3.5 py-2.5 rounded-lg text-sm border bg-background font-mono tracking-widest outline-none transition-all
                    ${isMatch
                      ? 'border-destructive ring-2 ring-destructive/25 text-destructive'
                      : 'border-border focus:border-destructive/50 focus:ring-2 focus:ring-destructive/15'
                    }
                    disabled:opacity-50 disabled:cursor-not-allowed`}
                />
                {apiError && (
                  <p className="text-xs text-destructive mt-1">{apiError}</p>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-1">
                <button
                  id="delete-modal-cancel-btn"
                  onClick={onClose}
                  disabled={loading}
                  className="flex-1 px-4 py-2.5 rounded-lg border border-border text-sm font-medium text-muted-foreground hover:bg-muted/60 hover:text-foreground transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <motion.button
                  id="delete-modal-confirm-btn"
                  whileTap={{ scale: 0.97 }}
                  disabled={loading}
                  onClick={handleDelete}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all
                    ${isMatch
                      ? 'bg-destructive text-white hover:bg-destructive/90 shadow-sm'
                      : 'bg-destructive/20 text-destructive/60 cursor-not-allowed'
                    }
                    disabled:opacity-60`}
                >
                  {loading ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /> Deleting…</>
                  ) : (
                    'Delete my account'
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
