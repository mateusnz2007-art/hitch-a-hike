import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { calcAge } from '@/lib/graph';
import Button from '@/components/Button';
import { Field, Select } from '@/components/Field';
import { Car, ShieldCheck, AlertCircle } from 'lucide-react';

interface Props {
  uid: string | null;
  onDone: () => void;
}

export default function AuthView({ uid, onDone }: Props) {
  const [mode, setMode] = useState<'in' | 'up'>(uid ? 'up' : 'in');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [name, setName] = useState('');
  const [dob, setDob] = useState('');
  const [gender, setGender] = useState<'Female' | 'Male' | 'Other'>('Female');
  const [confirm, setConfirm] = useState(false);
  const [idFile, setIdFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const up = mode === 'up' || uid;

  const fail = (m: string) => {
    setError(m);
    setBusy(false);
  };

  const submit = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (!uid) {
        if (!email || pw.length < 6) {
          fail('Enter your email and a password of 6+ characters');
          return;
        }
        if (mode === 'in') {
          const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
          if (error) {
            fail(error.message);
            return;
          }
          setBusy(false);
          return;
        }
        const { data, error } = await supabase.auth.signUp({ email, password: pw });
        if (error) {
          if (error.message.includes('weak') || error.message.includes('pwned')) {
            fail('That password is too common. Please use a stronger password with at least 8 characters, mixing letters, numbers and symbols.');
          } else {
            fail(error.message);
          }
          return;
        }
        if (!data.session) {
          setInfo('Account created. Check your email to confirm, then log in.');
          setMode('in');
          setBusy(false);
          return;
        }
      }

      if (!name) {
        fail('Please enter your name');
        return;
      }
      const age = calcAge(dob);
      if (age === null) {
        fail('Please enter your date of birth');
        return;
      }
      if (age < 18) {
        fail('Hitch a Hike is for people aged 18 or over');
        return;
      }
      if (!confirm) {
        fail('Please tick the box to confirm you are 18 or older');
        return;
      }

      const { data: sess } = await supabase.auth.getSession();
      const id = sess.session!.user.id;
      const { error: pe } = await supabase.from('profiles').insert({
        id,
        name,
        age,
        gender,
        id_status: idFile ? 'submitted' : 'not_verified',
      });
      if (pe) {
        fail(pe.message);
        return;
      }
      if (idFile) {
        const safeName = idFile.name.replace(/[^\w.]/g, '_');
        const { error: ue } = await supabase.storage
          .from('verification')
          .upload(`${id}/id-${Date.now()}-${safeName}`, idFile);
        if (ue) setError('Profile saved, but the ID photo did not upload: ' + ue.message);
      }
      onDone();
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-forest-50 via-sage-50 to-moss-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md animate-slide-up">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-600 text-white shadow-lg shadow-forest-600/30">
            <Car className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-forest-800">Hitch a Hike</h1>
          <p className="mt-1 text-sm text-sage-600">Peer-to-peer lifts, Rolleston to Christchurch</p>
        </div>

        <div className="rounded-2xl border border-forest-100 bg-white p-6 shadow-card">
          <h2 className="text-lg font-bold text-forest-800">
            {uid ? 'Finish your profile' : mode === 'up' ? 'Create your account' : 'Welcome back'}
          </h2>
          <p className="mt-1 mb-4 text-sm text-sage-600">Free, community-run lifts. 18+ only.</p>

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-danger-200 bg-danger-50 p-3 text-sm text-danger-700 animate-fade-in">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}
          {info && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-700 animate-fade-in">
              <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0" />
              <span>{info}</span>
            </div>
          )}

          {!uid && (
            <div className="space-y-3">
              <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              <Field
                label="Password (6+ characters)"
                type="password"
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                hint={mode === 'up' ? 'Use 8+ characters with a mix of letters, numbers and symbols — common passwords are blocked.' : undefined}
              />
            </div>
          )}

          {up && (
            <div className="space-y-3 mt-3">
              <Field label="Name" value={name} onChange={(e) => setName(e.target.value)} />
              <Field label="Date of birth" type="date" value={dob} onChange={(e) => setDob(e.target.value)} />
              <Select label="Gender" value={gender} onChange={(e) => setGender(e.target.value as 'Female' | 'Male' | 'Other')}>
                <option>Female</option>
                <option>Male</option>
                <option>Other</option>
              </Select>
              <label className="flex items-start gap-2.5 text-sm text-forest-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirm}
                  onChange={(e) => setConfirm(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-forest-300 text-forest-600 focus:ring-forest-500"
                />
                <span>I confirm I am 18 or older</span>
              </label>
              <Field label="ID photo (optional — adds an 'ID submitted' tag)" type="file" accept="image/*" onChange={(e) => setIdFile(e.target.files?.[0] ?? null)} />
            </div>
          )}

          <div className="mt-5 flex gap-2">
            <Button variant="primary" onClick={submit} disabled={busy} className="flex-1">
              {busy ? 'Please wait…' : uid ? 'Save profile' : mode === 'up' ? 'Create account' : 'Log in'}
            </Button>
            {!uid && (
              <Button variant="ghost" onClick={() => { setMode(mode === 'up' ? 'in' : 'up'); setError(null); setInfo(null); }}>
                {mode === 'up' ? 'I have an account' : 'Create one'}
              </Button>
            )}
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl bg-forest-50 p-3 text-xs text-sage-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 flex-shrink-0 text-forest-500" />
            <span>Your age and gender are shown to other users. Your date of birth is not stored. ID photos go to a private folder only you and the admin can open.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
