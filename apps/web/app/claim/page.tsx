'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Github } from 'lucide-react';
import { api } from '@/lib/api';
import { authConfigured, DEMO_MODE, fetchMe, GITHUB_SIGNIN, signInWithGitHub, supabase } from '@/lib/session';
import { Cta } from '@/components/Cta';

const KEY = 'pramaan_claim_token';
const mem = {
  get() { try { return window.sessionStorage.getItem(KEY); } catch { return null; } },
  set(v: string | null) { try { if (v === null) window.sessionStorage.removeItem(KEY); else window.sessionStorage.setItem(KEY, v); } catch {} },
};

/**
 * Where an invitation link lands. The token stays in the URL fragment (never sent to a server in logs).
 */
export default function ClaimPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<string | null | undefined>(undefined);
  const [mode, setMode] = useState<'in' | 'up'>('up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    const readHash = () => {
      const m = /[#&]t=([A-Za-z0-9_-]+)/.exec(window.location.hash);
      if (m) { mem.set(m[1]); window.history.replaceState(null, '', window.location.pathname); }
      setToken(mem.get());
    };
    readHash();
    window.addEventListener('hashchange', readHash);
    if (!authConfigured) { setSignedIn(null); return () => window.removeEventListener('hashchange', readHash); }
    supabase().auth.getSession().then(({ data }) => setSignedIn(data.session?.user.email ?? null));
    return () => window.removeEventListener('hashchange', readHash);
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(null); setInfo(null);
    const auth = supabase().auth;
    const res = mode === 'up' ? await auth.signUp({ email, password }) : await auth.signInWithPassword({ email, password });
    setBusy(false);
    if (res.error) { setError(res.error.message); return; }
    if (res.data.session) { setSignedIn(res.data.session.user.email ?? email); return; }
    setInfo('Check your email to confirm your address, then reopen your invitation link.');
  }

  async function join() {
    if (!token) return;
    setBusy(true); setError(null);
    try {
      const r = await api<{ workspace: string }>('/api/auth/claim', { body: { token } });
      mem.set(null);
      await fetchMe(true);
      router.replace(`/${r.workspace}`);
    } catch (e: any) { setError(e.message); setBusy(false); }
  }

  const step1Done = typeof signedIn === 'string';

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-14">
      <div>
        <Link href="/" className="font-display text-3xl font-medium tracking-tight">pramaan<span className="text-brand">.</span></Link>
        <h1 className="mt-5 font-display text-3xl font-light">Join your college</h1>
        <p className="mt-1.5 text-sm text-muted">Your placement office invited you. Complete these two steps to activate your workspace.</p>
      </div>

      {!DEMO_MODE && authConfigured && token && (
        <div className="grid grid-cols-2 gap-2 text-xs font-semibold">
          <div className={`flex items-center gap-1.5 rounded-2xl border px-3 py-2 ${step1Done ? 'border-ink bg-ink text-white' : 'border-brand bg-brand/10 text-brand'}`}>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> 1. Verify sign-in
          </div>
          <div className={`flex items-center gap-1.5 rounded-2xl border px-3 py-2 ${step1Done ? 'border-brand bg-brand/10 text-brand' : 'border-line bg-card text-muted'}`}>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> 2. Claim college role
          </div>
        </div>
      )}

      {error && <p role="alert" className="rounded-2xl border border-red-600/40 bg-red-600/10 p-3.5 text-sm">{error}</p>}
      {info && <p role="status" className="rounded-2xl border border-brand/30 bg-brand/10 p-3.5 text-sm">{info}</p>}

      {DEMO_MODE && <p className="rounded-2xl border border-line bg-card p-5 text-sm text-muted">Offline demo has no live invitations. Run with Supabase credentials to claim invites.</p>}
      {!DEMO_MODE && !authConfigured && <p className="rounded-2xl border border-line bg-card p-5 text-sm text-muted">Sign-in is not configured yet.</p>}

      {!DEMO_MODE && authConfigured && !token && (
        <div className="rounded-3xl border border-line bg-card p-6 text-sm">
          <p className="font-semibold">No invitation token detected</p>
          <p className="mt-1 text-muted">Open the full invitation link sent by your college placement office (the token after <code>#t=</code> is kept strictly in your browser). Already claimed? <Link href="/login" className="font-semibold text-brand underline">Sign in →</Link></p>
        </div>
      )}

      {!DEMO_MODE && authConfigured && token && signedIn === null && (
        <form onSubmit={submit} className="flex flex-col gap-4 rounded-3xl border border-line bg-card p-6">
          <div className="flex gap-1.5 rounded-2xl border border-line bg-paper p-1 text-xs" role="tablist">
            <button type="button" role="tab" aria-selected={mode === 'up'} onClick={() => setMode('up')} className={`flex-1 rounded-xl py-1.5 font-semibold ${mode === 'up' ? 'bg-ink text-white' : 'text-muted'}`}>Create password</button>
            <button type="button" role="tab" aria-selected={mode === 'in'} onClick={() => setMode('in')} className={`flex-1 rounded-xl py-1.5 font-semibold ${mode === 'in' ? 'bg-ink text-white' : 'text-muted'}`}>I already have an account</button>
          </div>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Invited email
            <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm font-normal focus:border-brand focus:bg-white focus:outline-none" />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-semibold">Password (8+ characters)
            <input type="password" required minLength={8} autoComplete={mode === 'up' ? 'new-password' : 'current-password'} value={password} onChange={e => setPassword(e.target.value)} className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm font-normal focus:border-brand focus:bg-white focus:outline-none" />
          </label>
          <Cta type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'up' ? 'Create account' : 'Sign in'}</Cta>
          {GITHUB_SIGNIN && (
            <>
              <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" /><span>or</span><span className="h-px flex-1 bg-line" /></div>
              <button type="button" onClick={async () => { setError(await signInWithGitHub('/claim')); }} className="flex items-center justify-center gap-2 rounded-[14px] border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:border-brand">
                <Github className="h-4 w-4" /> Continue with GitHub
              </button>
            </>
          )}
        </form>
      )}

      {!DEMO_MODE && authConfigured && token && typeof signedIn === 'string' && (
        <div className="flex flex-col gap-4 rounded-3xl border-2 border-brand/30 bg-card p-6">
          <p className="text-sm">Signed in as <b>{signedIn}</b>. Your invitation token is ready to activate.</p>
          <Cta onClick={join} disabled={busy}>{busy ? 'Activating…' : 'Join my college workspace →'}</Cta>
          <button type="button" className="text-xs font-semibold text-muted underline" onClick={async () => { await supabase().auth.signOut(); setSignedIn(null); }}>Use a different account</button>
        </div>
      )}
    </main>
  );
}
