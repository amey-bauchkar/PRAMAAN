'use client';

import Link from 'next/link';
import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { fmtDate, useApi } from '@/lib/api';
import { PROOF_LABEL } from '@/components/ui';
import { Cta } from '@/components/Cta';

/** One-click resume (ST-01): generated from verified proof; print or save as PDF from the browser. */
export default function ResumePage() {
  const { data, error } = useApi('/api/v2/student/resume');
  if (error) return <p className="p-8 text-sm">{error} <Link className="font-semibold text-brand underline" href="/login">Sign in</Link></p>;
  if (!data) return <p className="p-12 text-center text-sm text-muted">Generating verified resume…</p>;

  const groups = new Map<string, any[]>();
  for (const s of data.verifiedSkills) groups.set(s.category, [...(groups.get(s.category) ?? []), s]);

  return (
    <div className="min-h-screen bg-card/50 px-4 py-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl">
        <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
          <Link href="/student/profile" className="text-sm font-semibold text-brand hover:underline">← Back to profile</Link>
          <Cta onClick={() => window.print()}>Print or save as PDF</Cta>
        </div>

        <article className="rounded-3xl border border-line bg-white p-8 shadow-sm sm:p-10 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          {/* Header */}
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink pb-5">
            <div>
              <h1 className="font-display text-4xl font-medium tracking-tight">{data.name}</h1>
              <p className="mt-1.5 text-sm text-muted">{data.department} · {data.college}</p>
              <p className="mt-0.5 text-xs text-muted">Batch of {data.graduatingYear} · {data.email}</p>
            </div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 bg-card px-3 py-1 text-xs font-semibold">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" /> PRAMAAN Evidence-Backed
            </div>
          </header>

          {/* Academic snapshot */}
          <section className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-brand">Education & Academics</h2>
            <div className="mt-2.5 grid grid-cols-2 gap-3 rounded-2xl border border-line bg-card/60 p-4 sm:grid-cols-4 print:bg-white">
              <div><p className="text-[11px] uppercase text-muted">CGPA</p><p className="font-display text-xl font-medium">{data.academics.cgpa ?? '—'}</p></div>
              <div><p className="text-[11px] uppercase text-muted">{data.academics.diplomaPct ? 'Diploma' : '12th %'}</p><p className="font-display text-xl font-medium">{data.academics.diplomaPct ?? data.academics.twelfthPct ?? '—'}%</p></div>
              <div><p className="text-[11px] uppercase text-muted">10th %</p><p className="font-display text-xl font-medium">{data.academics.tenthPct ? `${data.academics.tenthPct}%` : '—'}</p></div>
              <div><p className="text-[11px] uppercase text-muted">Graduating</p><p className="font-display text-xl font-medium">{data.graduatingYear}</p></div>
            </div>
          </section>

          {/* Verified skills grouped cleanly */}
          <section className="mt-6">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-brand">Verified Skills</h2>
            <div className="mt-2.5 flex flex-col gap-3">
              {[...groups.entries()].map(([cat, items]) => (
                <div key={cat} className="border-b border-line/60 pb-2.5 last:border-b-0">
                  <p className="text-xs font-semibold text-muted">{cat}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {items.map(s => (
                      <span key={s.name} className="inline-flex items-center gap-1.5 rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs">
                        <span className="font-semibold text-ink">{s.name}</span>
                        <span className="text-muted">· {(PROOF_LABEL[s.proofLevel] ?? s.proofLevel).replace('Level ', 'L')}</span>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Code-backed projects */}
          {data.projects.length > 0 && (
            <section className="mt-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-brand">Code-Verified Projects</h2>
              <ul className="mt-2.5 flex flex-col gap-2 text-sm">
                {data.projects.map((p: any) => (
                  <li key={`${p.skill}:${p.path}`} className="flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-line/70 px-3.5 py-2">
                    <span><span className="font-semibold">{p.skill}</span>{p.description && p.description !== p.path ? ` · ${p.description}` : ''}</span>
                    <span className="font-mono text-xs text-muted">{p.path}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Practice drive & Coding profiles */}
          {(data.latestMock || data.profiles.length > 0) && (
            <section className="mt-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-brand">Assessments & Coding Profiles</h2>
              <div className="mt-2.5 flex flex-col gap-1.5 text-sm">
                {data.latestMock && <p>Practice Drive ({data.latestMock.role}): <span className="font-semibold">{data.latestMock.totalPercent}%</span> overall ({fmtDate(data.latestMock.at)})</p>}
                {data.profiles.map((p: any) => (
                  <p key={p.provider}><span className="font-semibold capitalize">{p.provider}</span> @{p.handle}: {Object.entries(p.stats ?? {}).map(([k, v]) => `${k} ${v}`).join(' · ')}</p>
                ))}
              </div>
            </section>
          )}

          <footer className="mt-8 border-t border-line pt-4 text-xs text-muted">
            {data.note} Generated {fmtDate(data.generatedAt)} by PRAMAAN. Proof levels: L1 Code found · L2 Tested · L3 Explained or Mentor approved.
          </footer>
        </article>
      </div>
    </div>
  );
}
