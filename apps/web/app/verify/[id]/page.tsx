'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Copy, ShieldAlert } from 'lucide-react';
import { API_URL } from '@/lib/session';
import { PROOF_LABEL } from '@/components/ui';

/** Public Skill Passport verification: no sign-in, anyone the student shares the link with. */
export default function VerifyPage() {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/api/public/credentials/${id}`).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setData(j); }).catch(e => setError(e.message));
  }, [id]);

  if (error) return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <Link href="/" className="font-display text-2xl font-medium">pramaan<span className="text-brand">.</span></Link>
      <div className="mt-6 rounded-3xl border border-red-600/40 bg-red-600/5 p-6">
        <h1 className="font-display text-2xl font-semibold">Certificate not found</h1>
        <p className="mt-2 text-sm text-muted">{error}</p>
      </div>
    </main>
  );
  if (!data) return <main className="p-12 text-center text-sm text-muted">Checking credential signature…</main>;

  const c = data.credential, ok = data.check.valid;
  const copyUrl = () => {
    navigator.clipboard.writeText(window.location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  };

  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-12">
      <div className="flex items-center justify-between gap-3">
        <Link href="/" className="font-display text-2xl font-medium tracking-tight">pramaan<span className="text-brand">.</span></Link>
        <button type="button" onClick={copyUrl} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-1.5 text-xs font-semibold hover:border-brand">
          <Copy className="h-3.5 w-3.5" /> {copied ? 'Link copied ✓' : 'Copy verification link'}
        </button>
      </div>

      <div className={`rounded-3xl border-2 bg-card p-6 sm:p-8 ${ok ? 'border-ink' : 'border-red-600'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand">
            <Award className="h-4 w-4" /> PRAMAAN Skill Certificate · Open Badges 3.0
          </span>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${ok ? 'bg-ink text-white' : 'bg-red-600 text-white'}`}>
            {ok ? <CheckCircle2 className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
            {ok ? 'Valid & Signed' : 'Invalid / Revoked'}
          </span>
        </div>

        {!ok && <ul className="mt-3 list-disc pl-5 text-sm text-red-700">{data.check.reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>}

        <div className="mt-5">
          <h1 className="font-display text-3xl font-medium">{c.credentialSubject.achievement.name}</h1>
          <p className="mt-1 text-sm text-muted">Awarded to <span className="font-semibold text-ink">{c.credentialSubject.name}</span></p>
        </div>

        <dl className="mt-5 grid gap-3 rounded-2xl border border-line bg-paper p-4 text-sm sm:grid-cols-2">
          <div><dt className="text-xs text-muted">How proven</dt><dd className="mt-0.5 font-medium">{c.credentialSubject.achievement.description}</dd></div>
          <div><dt className="text-xs text-muted">Issued by</dt><dd className="mt-0.5 font-medium">{c.issuer.name}</dd></div>
          <div><dt className="text-xs text-muted">Validity period</dt><dd className="mt-0.5 font-medium">{new Date(c.validFrom).toLocaleDateString('en-IN')} – {new Date(c.validUntil).toLocaleDateString('en-IN')}</dd></div>
          <div><dt className="text-xs text-muted">Ed25519 Signature</dt><dd className="mt-0.5 font-medium">{data.check.signatureValid ? 'Authentic college signature ✓' : 'Signature mismatch'} <span className="block font-mono text-[11px] text-muted">{data.issuerKeyId}</span></dd></div>
        </dl>

        {c.evidence?.length > 0 && (
          <div className="mt-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Pinned Evidence</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {c.evidence.map((e: any) => <li key={e.id} className="rounded-xl border border-line bg-white px-3 py-2">{e.description}</li>)}
            </ul>
          </div>
        )}
      </div>

      <details className="rounded-2xl border border-line bg-card p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Inspect W3C Verifiable Credential (JSON-LD)</summary>
        <pre className="mt-3 overflow-x-auto rounded-xl border border-line bg-paper p-3 text-xs">{JSON.stringify(c, null, 2)}</pre>
      </details>
      <p className="text-xs text-muted">{Object.keys(PROOF_LABEL).length ? 'Proof levels: Level 1 Code found · Level 2 Tested · Level 3 Explained or Mentor approved.' : ''}</p>
    </main>
  );
}
