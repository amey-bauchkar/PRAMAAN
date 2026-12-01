'use client';

import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, Minus, Plus, ShieldCheck } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, ProofBadge, pushToast } from '../ui';

export function Search() {
  const params = useSearchParams();
  const candidate = params.get('candidate');
  const drive = params.get('drive');
  if (candidate && drive) return <EvidenceCard id={candidate} driveId={drive} />;
  return <SearchView />;
}

function SearchView() {
  const { data, error } = useApi('/api/v2/recruiter/drives');
  const act = useAction();
  const [driveId, setDriveId] = useState('');
  const [filters, setFilters] = useState<{ slug: string; proof: string }[]>([{ slug: 'sql', proof: 'L2' }]);
  const [maxAge, setMaxAge] = useState('');
  const [res, setRes] = useState<any>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => { if (data && !driveId && data.drives[0]) setDriveId(data.drives[0].id); }, [data, driveId]);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  if (data.drives.length === 0) return <Empty>You do not have access to any drive yet. The placement office grants access one drive at a time.</Empty>;

  const search = async () => {
    const q = filters.filter(f => f.slug).map(f => `${f.slug}:${f.proof}`).join(',');
    const r = await act.run(() => api(`/api/v2/recruiter/search?driveId=${driveId}&skills=${encodeURIComponent(q)}${maxAge ? `&maxAgeDays=${maxAge}` : ''}`));
    if (r) { setRes(r); setPicked([]); }
  };
  const shortlist = async () => {
    const r = await act.run(() => api('/api/v2/recruiter/shortlist', { body: { driveId, studentIds: picked } }));
    if (r) { setMsg(r.message); pushToast(r.message); }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="AD-08 · Verified discovery" title="Candidate Search">
        View opted-in candidates eligible for your drive. Every result lists exact proof reasons — zero unexplained black-box scores.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <Card title="Filter by verified skills & recency">
        <div className="grid gap-4 md:grid-cols-[2fr_3fr_1fr_auto] md:items-end">
          <Field label="Drive">
            <select className={inputCls} value={driveId} onChange={e => setDriveId(e.target.value)}>
              {data.drives.map((d: any) => <option key={d.id} value={d.id}>{d.title} · expires {fmtDate(d.accessUntil)}</option>)}
            </select>
          </Field>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">Required verified skills</span>
              <Button kind="ghost" size="sm" onClick={() => setFilters([...filters, { slug: '', proof: 'L1' }])}><Plus className="h-3.5 w-3.5" /> Add skill</Button>
            </div>
            {filters.map((f, i) => (
              <div key={i} className="flex items-center gap-2">
                <select aria-label="Skill" className={`${inputCls} flex-1`} value={f.slug} onChange={e => setFilters(filters.map((x, j) => j === i ? { ...x, slug: e.target.value } : x))}>
                  <option value="">Choose skill…</option>
                  {data.skills.map((s: any) => <option key={s.slug} value={s.slug}>{s.name}</option>)}
                </select>
                <select aria-label="Minimum proof level" className={inputCls} value={f.proof} onChange={e => setFilters(filters.map((x, j) => j === i ? { ...x, proof: e.target.value } : x))}>
                  {['L1', 'L2', 'L3'].map(p => <option key={p} value={p}>L{p.slice(1)}+</option>)}
                </select>
                {filters.length > 1 && <Button kind="secondary" size="sm" onClick={() => setFilters(filters.filter((_, j) => j !== i))}>×</Button>}
              </div>
            ))}
          </div>
          <Field label="Checked within (days)">
            <input className={inputCls} type="number" value={maxAge} onChange={e => setMaxAge(e.target.value)} placeholder="Any" />
          </Field>
          <Button busy={act.busy} onClick={search}>Search</Button>
        </div>
      </Card>

      {res && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted"><span className="font-semibold text-ink">{res.results.length}</span> of {res.poolSize} shared candidates matched · {res.sortOrder}</p>
            {picked.length > 0 && (
              <Button busy={act.busy} onClick={shortlist}>Propose shortlist of {picked.length} to TPO</Button>
            )}
          </div>

          {res.results.length === 0 ? <Empty>No candidates matched all selected filters.</Empty> : (
            <ul className="grid gap-3 md:grid-cols-2">
              {res.results.map((c: any) => {
                const selected = picked.includes(c.studentId);
                return (
                  <li key={c.studentId} className={`flex flex-col justify-between gap-3 rounded-3xl border p-5 transition ${selected ? 'border-brand bg-brand/[0.04]' : 'border-line bg-card hover:border-brand/60'}`}>
                    <div className="flex items-start justify-between gap-3">
                      <label className="flex cursor-pointer items-start gap-2.5">
                        <input type="checkbox" className="mt-1" aria-label={`Select ${c.displayName}`} checked={selected} onChange={e => setPicked(e.target.checked ? [...picked, c.studentId] : picked.filter(x => x !== c.studentId))} />
                        <div>
                          <Link href={`/recruiter/search?candidate=${c.studentId}&drive=${driveId}`} className="font-display text-lg font-medium hover:text-brand hover:underline">{c.displayName}</Link>
                          <p className="text-xs text-muted">{c.branch}</p>
                        </div>
                      </label>
                      <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold tabular-nums text-white">
                        {c.matchedCount}/{c.matchedCount + c.unmatched.length} matched
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5 text-xs">
                      {c.matched.map((m: any, i: number) => (
                        <div key={i} className="flex items-center gap-1.5 rounded-xl border border-line bg-paper px-2.5 py-1.5 font-medium text-ink">
                          <Check className="h-3.5 w-3.5 shrink-0 text-brand" /> {m.reason}
                        </div>
                      ))}
                      {c.unmatched.map((u: any, i: number) => (
                        <div key={`u${i}`} className="flex items-center gap-1.5 rounded-xl border border-dashed border-line px-2.5 py-1.5 text-muted">
                          <Minus className="h-3.5 w-3.5 shrink-0" /> {u.skill}: {u.reason}
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-end border-t border-line/60 pt-2.5">
                      <Link href={`/recruiter/search?candidate=${c.studentId}&drive=${driveId}`} className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                        Open Evidence Card <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function EvidenceCard({ id, driveId }: { id: string; driveId: string }) {
  const { data, error } = useApi(`/api/v2/recruiter/candidates/${id}?driveId=${driveId}`);
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Candidate Evidence Card"
        title={data.name}
        actions={data.application ? <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold capitalize text-brand">Stage: {data.application.stage.replace('_', ' ')}</span> : undefined}
      >
        {data.department} · Batch of {data.graduatingYear} · CGPA <span className="font-semibold text-ink">{data.cgpa ?? '—'}</span>
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />
      <Notice>{data.note}</Notice>

      <div className="grid gap-4 lg:grid-cols-2">
        {data.skills.map((s: any) => (
          <Card
            key={s.name}
            title={<span className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand" /> {s.name}</span>}
            subtitle={`Verified ${fmtDate(s.verifiedAt)} · Valid until ${fmtDate(s.validUntil)} · Depth ${s.level}/3`}
            actions={<ProofBadge level={s.proofLevel} />}
          >
            <ul className="space-y-1.5 rounded-2xl border border-line bg-paper p-3 text-xs">
              {s.evidence.map((e: any, i: number) => (
                <li key={i} className="flex items-baseline justify-between gap-2">
                  <span>{e.description}</span>
                  <span className="shrink-0 font-mono text-[11px] text-muted">#{e.hash}</span>
                </li>
              ))}
            </ul>
            <div className="mt-3">
              <Button kind="pill" size="sm" busy={act.busy} onClick={async () => {
                const r = await act.run(() => api('/api/v2/recruiter/reprobe', { body: { studentId: id, skill: s.name } }));
                if (r) { setMsg(r.message); pushToast(r.message); }
              }}>Request L3 re-check</Button>
            </div>
          </Card>
        ))}
      </div>

      {data.mock && (
        <Card title={`Latest practice drive (${data.mock.role})`}>
          <div className="flex flex-wrap gap-2">
            {data.mock.rounds.map((r: any) => (
              <span key={r.round} className="rounded-full border border-line bg-paper px-3 py-1 text-sm font-medium">
                {r.round.replace('_', ' ')}: <b>{r.score}/{r.maxScore}</b>
              </span>
            ))}
          </div>
        </Card>
      )}
      <Link href="/recruiter/search" className="text-sm font-semibold text-brand hover:underline">← Back to candidate search</Link>
    </div>
  );
}
