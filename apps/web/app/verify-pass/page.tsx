'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import { API_URL } from '@/lib/session';
import { Cta } from '@/components/Cta';

const LABELS: Record<string, string> = { name: 'Name', branch: 'Branch', graduating_year: 'Graduating year', cgpa: 'CGPA' };

/** Public verifier for Eligibility Passes: no account needed. */
export default function VerifyPassPage() {
  const [verifier, setVerifier] = useState('');
  const [request, setRequest] = useState<{ requestCode: string; audience: string } | null>(null);
  const [presentation, setPresentation] = useState('');
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const call = async (path: string, body: unknown) => {
    setError(null); setBusy(true);
    try {
      const r = await fetch(`${API_URL}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error ?? 'Request failed.');
      return j;
    } finally { setBusy(false); }
  };

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-12">
      <div>
        <Link href="/" className="font-display text-2xl font-medium tracking-tight">pramaan<span className="text-brand">.</span></Link>
        <h1 className="mt-4 font-display text-4xl font-light">Verify an Eligibility Pass</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">Confirm a candidate qualifies for a drive using their college-signed SD-JWT pass — seeing only what they chose to disclose. Zero login required.</p>
      </div>
      {error && <p role="alert" className="rounded-2xl border border-red-600/40 bg-red-600/10 p-3.5 text-sm">{error}</p>}

      <div className="grid gap-5 md:grid-cols-2">
        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-card p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Step 1 · For Recruiters</p>
            <h2 className="mt-1 font-display text-xl">Create a challenge code</h2>
            <p className="mt-1 text-xs text-muted">Prevents replay attacks: each code binds to your organization for 15 minutes.</p>
            <label className="mt-4 flex flex-col gap-1.5 text-sm font-semibold">Your organization
              <input className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm font-normal focus:border-brand focus:bg-white focus:outline-none" value={verifier} onChange={e => setVerifier(e.target.value)} placeholder="e.g. Nimbus Analytics" />
            </label>
          </div>
          <div>
            <Cta disabled={busy || verifier.trim().length < 3} onClick={async () => { try { setRequest(await call('/api/public/pass-requests', { verifier })); setResult(null); } catch (e: any) { setError(e.message); } }}>Create request code</Cta>
            {request && (
              <div className="mt-4 rounded-2xl border border-line bg-paper p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">Share with student (15 min):</span>
                  <button type="button" onClick={() => { navigator.clipboard.writeText(request.requestCode); setCopied(true); setTimeout(() => setCopied(false), 2000); }} className="inline-flex items-center gap-1 font-semibold text-brand">
                    <Copy className="h-3 w-3" /> {copied ? 'Copied ✓' : 'Copy'}
                  </button>
                </div>
                <p className="mt-1.5 break-all rounded-xl border border-line bg-white p-2 font-mono">{request.requestCode}</p>
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col justify-between gap-4 rounded-3xl border border-line bg-card p-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Step 2 · Check Pass</p>
            <h2 className="mt-1 font-display text-xl">Paste student&apos;s presentation</h2>
            <p className="mt-1 text-xs text-muted">Verified locally against college Ed25519 public key and student P-256 holder signature.</p>
            <textarea className="mt-4 w-full rounded-2xl border border-line bg-paper p-3 font-mono text-xs focus:border-brand focus:bg-white focus:outline-none" rows={5} value={presentation} onChange={e => setPresentation(e.target.value)} placeholder="Paste SD-JWT presentation token here..." />
          </div>
          <div>
            <Cta disabled={busy || presentation.length < 20} onClick={async () => { try { setResult(await call('/api/public/passes/verify', { presentation })); } catch (e: any) { setError(e.message); } }}>Verify pass</Cta>
          </div>
        </section>
      </div>

      {result && (
        <section className={`rounded-3xl border-2 bg-card p-6 ${result.valid ? 'border-ink' : 'border-red-600'}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <span className={`inline-flex items-center gap-2 font-display text-2xl font-medium ${result.valid ? 'text-ink' : 'text-red-700'}`}>
              {result.valid ? <CheckCircle2 className="h-6 w-6 text-brand" /> : <ShieldAlert className="h-6 w-6 text-red-600" />}
              {result.valid ? 'Valid Eligibility Pass' : 'Pass Not Valid'}
            </span>
            <span className="rounded-full border border-line bg-paper px-3 py-0.5 text-xs font-semibold">RFC 9901 SD-JWT</span>
          </div>
          {!result.valid && <ul className="mt-3 list-disc pl-5 text-sm text-red-700">{result.errors.map((e: string, i: number) => <li key={i}>{e}</li>)}</ul>}
          {result.visible?.drive && (
            <dl className="mt-4 grid gap-3 rounded-2xl border border-line bg-paper p-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted">Eligible for</dt><dd className="font-semibold">{result.visible.drive} · {result.visible.company}</dd></div>
              <div><dt className="text-xs text-muted">Issued by</dt><dd>{result.visible.college} (rules v{result.visible.rule_version})</dd></div>
              <div><dt className="text-xs text-muted">Holder binding</dt><dd>{result.keyBound ? 'Confirmed device key ✓' : 'Unbound'}</dd></div>
              <div><dt className="text-xs text-muted">Zero-knowledge privacy</dt><dd>{result.hiddenCount} hidden claim(s) withheld by student</dd></div>
              {Object.entries(result.disclosed).map(([k, v]) => (
                <div key={k}><dt className="text-xs text-muted">{LABELS[k] ?? 'Meets predicate'}</dt><dd className="font-semibold">{String(v)}</dd></div>
              ))}
            </dl>
          )}
        </section>
      )}
    </main>
  );
}
