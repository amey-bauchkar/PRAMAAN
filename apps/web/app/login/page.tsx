'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Github, ShieldCheck } from 'lucide-react';
import { API_URL, authConfigured, DEMO_MODE, demoSignIn, fetchMe, GITHUB_SIGNIN, signInWithGitHub, supabase } from '@/lib/session';
import { Cta } from '@/components/Cta';

interface Persona { key: string; label: string; role: string; workspace: string }

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [personas, setPersonas] = useState<Persona[] | null>(null);
  const [ledgerOrg, setLedgerOrg] = useState<string | null>(null);

  useEffect(() => {
    if (DEMO_MODE) {
      fetch(`${API_URL}/api/demo/ledger`).then(r => r.json()).then(d => setLedgerOrg(d.orgId ?? null)).catch(() => undefined);
      fetch(`${API_URL}/api/demo/personas`).then(r => r.json()).then(d => setPersonas(d.personas))
        .catch(() => setError(`The demo server is not running at ${API_URL}. Start it with: npm run demo`));
    }
    if (authConfigured || DEMO_MODE) fetchMe().then(async me => {
      if (me) { router.replace(`/${me.workspace}`); return; }
      if (authConfigured && (await supabase().auth.getSession()).data.session) {
        setError('You are signed in, but no college has added you yet. Open the invitation link from your placement office email to join.');
      }
    });
  }, [router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy('form'); setError(null);
    const { error: err } = await supabase().auth.signInWithPassword({ email, password });
    if (err) { setError(err.message); setBusy(null); return; }
    const me = await fetchMe(true);
    if (!me) { setError('You are signed in, but no college has added you yet. Open the invitation link from your placement office email to join.'); setBusy(null); return; }
    router.replace(`/${me.workspace}`);
  }

  async function asPersona(key: string, dest?: string) {
    setBusy(key); setError(null);
    const me = await demoSignIn(key);
    if (!me) { setError('Demo sign-in failed. Is the demo server running?'); setBusy(null); return; }
    router.replace(dest ?? `/${me.workspace}`);
  }

  const has = (key: string) => (personas ?? []).some(p => p.key === key);
  const candidate = (personas ?? []).find(p => p.key === 'candidate')?.label ?? 'the shortlisted student';
  const TOUR: { t: string; d: string; persona?: string; dest?: string }[] = [
    { t: 'See the placement ledger', d: 'Public verification log with zero PII. Your browser verifies the Merkle tree.' },
    { t: 'As the recruiter, sign an offer', d: `Neha Kapoor signs an offer for ${candidate} with a browser-held key.`, persona: 'recruiter', dest: '/recruiter/pipeline' },
    { t: 'As the student, accept it', d: `${candidate} cosigns acceptance and downloads a cryptographic receipt.`, persona: 'candidate', dest: '/student/offers' },
    { t: 'As the officer, verify or test tamper detection', d: 'Check every entry against the university witness.', persona: 'tpo', dest: '/tpo/ledger' },
    { t: 'As a student, replay a decision', d: 'Re-run a stored eligibility check against its saved rule version.', persona: 'rahul', dest: '/student/drives' },
  ];

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center gap-6 px-4 py-14">
      <div>
        <Link href="/" className="font-display text-3xl font-medium tracking-tight">pramaan<span className="text-brand">.</span></Link>
        <h1 className="mt-5 font-display text-4xl font-light">Sign in</h1>
        <p className="mt-2 text-sm text-muted">
          {DEMO_MODE
            ? 'Choose a demo persona below. All records are synthetic.'
            : 'Sign in with your provisioned college account. Accounts are mapped strictly to your assigned campus role.'}
        </p>
      </div>

      {error && <p role="alert" className="rounded-2xl border border-red-600/40 bg-red-600/10 p-4 text-sm font-medium text-red-800">{error}</p>}

      {DEMO_MODE && (
        <section className="rounded-3xl border border-line bg-card p-6" aria-label="Guided demo">
          <h2 className="font-display text-xl">Five-minute tour</h2>
          <p className="mt-1 text-sm text-muted">Receipts, not claims: trace one placement end-to-end.</p>
          <ol className="mt-4 flex flex-col gap-3">
            {TOUR.map((s, i) => (
              <li key={s.t} className="flex items-start justify-between gap-3 rounded-2xl border border-line/70 bg-paper p-3">
                <span className="min-w-0 text-sm"><span className="font-semibold">{i + 1}. {s.t}</span><span className="mt-0.5 block text-xs text-muted">{s.d}</span></span>
                {s.persona
                  ? <button type="button" disabled={!!busy || !has(s.persona)} onClick={() => asPersona(s.persona!, s.dest)} className="shrink-0 rounded-xl border border-line bg-white px-3.5 py-1.5 text-xs font-semibold hover:border-brand disabled:opacity-50">{busy === s.persona ? 'Opening…' : 'Open →'}</button>
                  : ledgerOrg ? <a href={`/ledger/${ledgerOrg}`} className="shrink-0 rounded-xl border border-line bg-white px-3.5 py-1.5 text-xs font-semibold hover:border-brand">Open →</a> : null}
              </li>
            ))}
          </ol>
        </section>
      )}

      {DEMO_MODE && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {(personas ?? []).map(p => (
            <li key={p.key}>
              <button type="button" onClick={() => asPersona(p.key)} disabled={!!busy}
                className="flex w-full flex-col items-start rounded-2xl border border-line bg-card p-4 text-left transition hover:border-brand disabled:opacity-60">
                <span className="font-display text-lg font-medium">{p.label}</span>
                <span className="mt-0.5 text-xs text-muted">{busy === p.key ? 'Signing in…' : p.role}</span>
              </button>
            </li>
          ))}
          {personas === null && !error && <li className="text-sm text-muted">Loading roles…</li>}
        </ul>
      )}

      {authConfigured && (
        <div className="rounded-3xl border border-line bg-card p-6 sm:p-7">
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold">College or work email
              <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@college.edu" className="rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm font-normal focus:border-brand focus:bg-white focus:outline-none" />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-semibold">Password
              <div className="relative">
                <input type={showPw ? 'text' : 'password'} required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-xl border border-line bg-paper px-3.5 py-2.5 pr-10 text-sm font-normal focus:border-brand focus:bg-white focus:outline-none" />
                <button type="button" onClick={() => setShowPw(s => !s)} aria-label={showPw ? 'Hide password' : 'Show password'} className="absolute right-3 top-2.5 text-muted hover:text-ink">
                  {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </label>
            <Cta type="submit" size="md" className="mt-1 w-full" disabled={busy === 'form'}>{busy === 'form' ? 'Signing in…' : 'Sign in'}</Cta>
          </form>

          {GITHUB_SIGNIN && (
            <>
              <div className="my-5 flex items-center gap-3 text-xs text-muted">
                <span className="h-px flex-1 bg-line" /><span>or</span><span className="h-px flex-1 bg-line" />
              </div>
              <button type="button" onClick={async () => { setError(await signInWithGitHub('/login')); }} className="flex w-full items-center justify-center gap-2 rounded-[14px] border border-line bg-white px-4 py-2.5 text-sm font-semibold transition hover:border-brand">
                <Github className="h-4 w-4" /> Continue with GitHub
              </button>
            </>
          )}
        </div>
      )}

      {!DEMO_MODE && !authConfigured && (
        <div className="rounded-3xl border border-line bg-card p-6 text-sm text-muted">
          Sign-in is not configured yet. Set <code>NEXT_PUBLIC_DEMO_MODE=true</code> or add Supabase keys to <code>apps/web/.env.local</code>.
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line/70 bg-paper px-4 py-3 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-brand" /> Invited by your college? Open your email link (<Link href="/claim" className="font-semibold text-ink underline">/claim</Link>).</span>
        <Link href="/verify-pass" className="font-semibold text-brand hover:underline">Verify Eligibility Pass →</Link>
      </div>
    </main>
  );
}
