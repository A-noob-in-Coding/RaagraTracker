import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { User, Upload, Camera, Check, Loader2, Trash2 } from 'lucide-react';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { useAuth } from '@/context/AuthContext';
import DeleteAccountModal from '../components/ui/DeleteAccountModal';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.08, duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] } }),
};

export default function ProfilePage() {
  const { user, updateProfile, deleteAccount } = useAuth();
  const navigate = useNavigate();
  const [name, setName]   = useState(user?.name  ?? '');
  const [avatar, setAvatar] = useState(user?.avatar ?? null);
  const [saving, setSaving] = useState(false);
  const [saved,  setSaved]  = useState(false);
  const [error,  setError]  = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  const handleFile = (file) => {
    if (!file) return;
    if (file.size > 1024 * 1024) { setError('File must be under 1MB.'); return; }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) { setError('Only JPG, PNG or WebP allowed.'); return; }
    const reader = new FileReader(); // data URL survives a reload, blob: URLs do not
    reader.onload = () => setAvatar(reader.result);
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    setSaving(true); setError('');
    try {
      await updateProfile({ name, avatar });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save profile.');
    } finally { setSaving(false); }
  };

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      <motion.div custom={0} initial="hidden" animate="visible" variants={fadeUp} className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Profile</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage your personal information</p>
      </motion.div>

      {/* Email read-only badge */}
      <motion.div custom={0.5} initial="hidden" animate="visible" variants={fadeUp} className="mb-4">
        <p className="text-xs text-muted-foreground mb-1">Account email (read-only)</p>
        <p className="text-sm font-medium text-foreground">{user?.email}</p>
      </motion.div>

      {/* Avatar */}
      <motion.div custom={1} initial="hidden" animate="visible" variants={fadeUp}
        className={`flex items-center gap-5 p-5 rounded-xl border bg-card shadow-sm mb-6 transition-colors ${isDragging ? 'border-primary ring-2 ring-primary/30' : 'border-border'}`}
        onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={e => { e.preventDefault(); setIsDragging(false); handleFile(e.dataTransfer.files[0]); }}>
        <div className="relative group cursor-pointer" onClick={() => document.getElementById('avatar-input').click()}>
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center overflow-hidden ring-2 ring-border group-hover:ring-primary transition-all">
            {avatar
              ? <img src={avatar} alt="Avatar" className="h-full w-full object-cover" />
              : <User className="h-8 w-8 text-muted-foreground" />}
          </div>
          <div className="absolute inset-0 rounded-full bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <Camera className="h-5 w-5 text-white" />
          </div>
        </div>
        <div className="flex-1">
          <p className="font-medium text-foreground text-sm">Profile photo</p>
          <p className="text-xs text-muted-foreground mt-0.5">JPG, PNG or WebP. 1MB max.</p>
        </div>
        <Button variant="outline" size="sm" className="gap-2 shrink-0"
          onClick={() => document.getElementById('avatar-input').click()}>
          <Upload className="h-4 w-4" /> Upload
        </Button>
        <input id="avatar-input" type="file" accept="image/jpeg,image/png,image/webp"
          className="hidden" onChange={e => handleFile(e.target.files?.[0])} />
      </motion.div>

      {/* Name */}
      <motion.div custom={2} initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-1.5 mb-5">
        <label className="text-sm font-medium text-foreground">Display name</label>
        <Input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" className="h-10" />
      </motion.div>

      {error && (
        <motion.div custom={3} initial="hidden" animate="visible" variants={fadeUp}
          className="rounded-md bg-destructive/10 border border-destructive/30 px-4 py-3 text-sm text-destructive mb-4">
          {error}
        </motion.div>
      )}

      <motion.div custom={4} initial="hidden" animate="visible" variants={fadeUp} className="flex justify-end">
        <Button onClick={handleSave} className="gap-2 min-w-[130px]" disabled={saved || saving}>
          {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Saving…</> : saved ? <><Check className="h-4 w-4" />Saved!</> : 'Save changes'}
        </Button>
      </motion.div>

      {/* ── Danger Zone ─────────────────────────────────── */}
      <motion.div custom={5} initial="hidden" animate="visible" variants={fadeUp}
        className="mt-10 rounded-xl border border-destructive/30 bg-destructive/5 p-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-destructive">Danger Zone</h2>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
              Permanently delete your account and all associated data — courses, tasks, and credentials.
              This action cannot be undone.
            </p>
          </div>
          <button
            id="open-delete-account-btn"
            onClick={() => setShowDeleteModal(true)}
            className="shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-lg border border-destructive/40 text-destructive text-sm font-medium hover:bg-destructive hover:text-white transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Delete account
          </button>
        </div>
      </motion.div>

      <DeleteAccountModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={async () => {
          await deleteAccount();
          navigate('/login', { replace: true });
        }}
      />
    </div>
  );
}
