import { useState, type FormEvent } from 'react';
import { LockKeyhole, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

interface Props { onClose: () => void }

export default function AuthDialog({ onClose }: Props) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true); setError(''); setMessage('');
    const normalizedEmail = email.trim().toLowerCase();
    const result = mode === 'signin'
      ? await supabase.auth.signInWithPassword({ email: normalizedEmail, password })
      : await supabase.auth.signUp({ email: normalizedEmail, password });
    setBusy(false);
    if (result.error) { setError(result.error.message); return; }
    if (mode === 'signup' && !result.data.session) {
      setMessage('Account created. Check your email to confirm it, then return here and sign in.');
      setMode('signin');
      setPassword('');
      return;
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/55 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="auth-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between"><div><span className="inline-flex rounded-lg bg-[#edf1f7] p-2 text-[#42536c]"><LockKeyhole size={18} /></span><h2 id="auth-title" className="mt-3 text-lg font-bold text-[#20252b]">{mode === 'signin' ? 'Editor sign in' : 'Create editor account'}</h2><p className="mt-1 text-sm text-[#68737c]">Only approved email addresses can make changes. Everyone else can continue viewing without signing in.</p></div><button onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></div>
        <form onSubmit={submit} className="mt-5 space-y-3">
          <label className="block text-sm font-medium text-slate-700">Email<input type="email" required autoComplete="email" value={email} onChange={event => setEmail(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:ring-2 focus:ring-slate-300" /></label>
          <label className="block text-sm font-medium text-slate-700">Password<input type="password" required minLength={8} autoComplete={mode === 'signin' ? 'current-password' : 'new-password'} value={password} onChange={event => setPassword(event.target.value)} className="mt-1 block w-full rounded-lg border border-slate-200 px-3 py-2.5 outline-none focus:ring-2 focus:ring-slate-300" /><span className="mt-1 block text-xs text-slate-500">At least 8 characters.</span></label>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}{message && <p role="status" className="text-sm text-emerald-700">{message}</p>}
          <button disabled={busy} className="w-full rounded-lg bg-[#1a2533] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#293b52] disabled:opacity-50">{busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}</button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600">{mode === 'signin' ? 'Approved editor but new here?' : 'Already have an account?'} <button onClick={() => { setMode(mode === 'signin' ? 'signup' : 'signin'); setError(''); setMessage(''); }} className="font-semibold text-blue-700 hover:underline">{mode === 'signin' ? 'Create account' : 'Sign in'}</button></p>
      </section>
    </div>
  );
}
