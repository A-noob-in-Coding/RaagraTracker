import { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { User, Upload, Camera, Check } from 'lucide-react';
import { Input } from '../components/ui/input';
import { Textarea } from '../components/ui/textarea';
import { Button } from '../components/ui/button';

const fadeUp = {
  hidden: { opacity: 0, y: 20 },
  visible: (i) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.45, ease: [0.25, 0.46, 0.45, 0.94] },
  }),
};

export default function ProfilePage() {
  const fileInputRef = useRef(null);

  const [avatar, setAvatar] = useState(null);
  const [firstName, setFirstName] = useState('Alex');
  const [lastName, setLastName] = useState('Chen');
  const [email, setEmail] = useState('alex.chen@acme.com');
  const [bio, setBio] = useState('Product engineer building developer tools. Passionate about design systems and component-driven architecture.');
  const [saved, setSaved] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const MAX_BIO = 160;

  const handleFile = (file) => {
    if (!file) return;
    if (file.size > 1024 * 1024) return alert('File must be under 1MB.');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return alert('Only JPG, PNG or WebP allowed.');
    const url = URL.createObjectURL(file);
    setAvatar(url);
  };

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <div className="max-w-2xl mx-auto py-10 px-4">
      {/* Header */}
      <motion.div custom={0} initial="hidden" animate="visible" variants={fadeUp} className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Profile</h1>
        <p className="text-sm text-muted-foreground mt-1">Manage your personal information and public profile</p>
      </motion.div>

      {/* Avatar */}
      <motion.div custom={1} initial="hidden" animate="visible" variants={fadeUp}
        className={`flex items-center gap-5 p-5 rounded-xl border bg-card shadow-sm mb-6 transition-colors ${isDragging ? 'border-primary ring-2 ring-primary/30' : 'border-border'}`}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => { e.preventDefault(); setIsDragging(false); handleFile(e.dataTransfer.files[0]); }}
      >
        <div className="relative group cursor-pointer" onClick={() => fileInputRef.current?.click()}>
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
        <Button
          variant="outline"
          size="sm"
          className="gap-2 shrink-0"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" /> Upload
        </Button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </motion.div>

      {/* Name Row */}
      <motion.div custom={2} initial="hidden" animate="visible" variants={fadeUp} className="grid grid-cols-2 gap-4 mb-5">
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-foreground">First name</label>
          <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="First name" className="h-10" />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="text-sm font-medium text-foreground">Last name</label>
          <Input value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Last name" className="h-10" />
        </div>
      </motion.div>

      {/* Email */}
      <motion.div custom={3} initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-1.5 mb-5">
        <label className="text-sm font-medium text-foreground">Email address</label>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" className="h-10" />
      </motion.div>

      {/* Bio */}
      <motion.div custom={4} initial="hidden" animate="visible" variants={fadeUp} className="flex flex-col gap-1.5 mb-6">
        <label className="text-sm font-medium text-foreground">Bio</label>
        <Textarea
          value={bio}
          onChange={(e) => setBio(e.target.value.slice(0, MAX_BIO))}
          placeholder="Tell others a bit about yourself…"
          className="min-h-[100px]"
        />
        <p className="text-xs text-muted-foreground">
          Brief description for your profile.{' '}
          <span className={bio.length >= MAX_BIO ? 'text-destructive font-medium' : ''}>
            {bio.length}/{MAX_BIO}
          </span>{' '}
          characters.
        </p>
      </motion.div>

      {/* Save Button */}
      <motion.div custom={5} initial="hidden" animate="visible" variants={fadeUp} className="flex justify-end">
        <Button onClick={handleSave} className="gap-2 min-w-[130px]" disabled={saved}>
          {saved ? (
            <><Check className="h-4 w-4" /> Saved!</>
          ) : (
            'Save changes'
          )}
        </Button>
      </motion.div>
    </div>
  );
}
