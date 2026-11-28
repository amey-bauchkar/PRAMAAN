'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Code2, ShieldCheck } from 'lucide-react';
import { api, fmtDate, fmtDateTime, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, PROOF_LABEL, ProofBadge, pushToast, StateBadge } from '../ui';
import { CodeBlock, CodeEditor, JudgeResults } from '../code';
import { Cta } from '@/components/Cta';

export function Proofs() {
  const params = useSearchParams();
  const skillId = params.get('skill');
  const probeId = params.get('probe');
  if (probeId) return <Probe id={probeId} />;
  if (skillId) return <SkillDetail id={skillId} />;
  return <ProofOverview />;
}

type SkillFilter = 'needs_action' | 'verified' | 'all';

function ProofOverview() {
  const profile = useApi('/api/v2/student/profile');
  const probes = useApi('/api/v2/student/probes');
  const [filter, setFilter] = useState<SkillFilter>('all');
  const [q, setQ] = useState('');

  if (!profile.data) return <Loading />;

  const skills = profile.data.skills as any[];
  const needsAction = skills.filter(s => s.state !== 'verified');
  const verified = skills.filter(s => s.state === 'verified');

  const visible = skills.filter(s => {
    if (filter === 'needs_action' && s.state === 'verified') return false;
    if (filter === 'verified' && s.state !== 'verified') return false;
    if (q.trim() && !`${s.name} ${s.category}`.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const levels = [
    ['Level 1', 'Code found', 'Shared repo with >=2 files, 50 lines & 2 weeks commit span, or verified certificate.'],
    ['Level 2', 'Tested', 'Passed a coding test, aptitude section, or learning task on the platform.'],
    ['Level 3', 'Explained', 'Answered a live question on your own code and modified it under hidden tests.'],
    ['Level 3', 'Mentor approved', 'Faculty mentor reviewed lab, hardware, or project work against the rubric.'],
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="ST-03" title="Prove a Skill">
        A skill only becomes Verified after it is checked. Select any skill below to inspect its proof trail or see the fastest check to level up.
      </PageHeader>

      {/* Compact 4-tier proof ladder */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {levels.map(([lvl, label, desc]) => (
          <div key={label} className="rounded-2xl border border-line bg-card p-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand">
              <ShieldCheck className="h-3.5 w-3.5" /> {lvl} · {label}
            </span>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">{desc}</p>
          </div>
        ))}
      </div>

      {/* Live L3 Code Ownership Check highlight */}
      {probes.data?.length > 0 && (
        <Card
          className="border-2 border-brand/35 bg-brand/[0.04]"
          title={<span className="flex items-center gap-2"><Code2 className="h-5 w-5 text-brand" /> Code ownership check ready (Level 3)</span>}
        >
          <div className="flex flex-col gap-3">
            {probes.data.map((p: any) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{p.skill} · <span className="font-mono text-xs text-muted">{p.file_path}</span></p>
                  <p className="mt-0.5 text-sm text-muted">{p.description} · {p.provenance === 'preloaded_demo_snapshot' ? 'sample demo code' : 'read from your repository'}</p>
                </div>
                <Cta href={`/student/proofs?probe=${p.id}`}>Start the check</Cta>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Structured Skills Directory (fixes Screenshot 1) */}
      <Card
        title={`Your skills (${skills.length})`}
        subtitle={`${verified.length} Verified · ${needsAction.length} needing proof`}
        actions={
          <input
            aria-label="Filter skills"
            className={`${inputCls} w-48 py-1.5 text-xs`}
            placeholder="Search skill or category…"
            value={q}
            onChange={e => setQ(e.target.value)}
          />
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <FilterTabs
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All skills', count: skills.length },
              { value: 'needs_action', label: 'Needs proof', count: needsAction.length },
              { value: 'verified', label: 'Verified', count: verified.length },
            ]}
          />
          <span className="text-xs text-muted">Click any skill for evidence history and next steps</span>
        </div>

        {visible.length === 0 ? (
          <Empty>No skills match your filter.</Empty>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {visible.map((s: any) => {
              const isVerified = s.state === 'verified';
              return (
                <Link
                  key={s.id}
                  href={`/student/proofs?skill=${s.id}`}
                  className={`group flex flex-col justify-between gap-3 rounded-2xl border p-4 transition hover:border-brand ${isVerified ? 'border-line bg-paper' : 'border-accent/80 bg-accent/[0.06]'}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-lg font-medium group-hover:text-brand">{s.name}</p>
                      <p className="text-xs text-muted">{s.category}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                      <StateBadge state={s.state} />
                      <ProofBadge level={s.proofLevel} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between border-t border-line/60 pt-2.5 text-xs">
                    <span className={s.expiresSoon ? 'font-semibold text-amber-700' : 'text-muted'}>
                      {isVerified
                        ? `Checked · valid until ${fmtDate(s.validUntil)}${s.expiresSoon ? ' (expiring soon)' : ''}`
                        : `${s.evidenceCount || 0} evidence item(s) · next step ready`}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-brand">
                      {isVerified ? 'Inspect' : 'Prove now'} <ArrowRight className="h-3 w-3 transition group-hover:translate-x-0.5" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}

const STAGES = [
  ['claimed', 'Claimed'],
  ['observed', 'Signal found'],
  ['evidence_linked', 'Evidence added'],
  ['verified', 'Verified'],
] as const;

function SkillDetail({ id }: { id: string }) {
  const { data, error } = useApi(`/api/v2/student/skills/${id}`);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const next: Record<string, React.ReactNode> = {
    claimed: <>Add your work on <Link className="font-semibold text-brand underline" href="/student/import">Add Your Work</Link>, or prove it in a <Link className="font-semibold text-brand underline" href="/student/mock-drive">Practice Drive</Link>.</>,
    observed: <>Take the <Link className="font-semibold text-brand underline" href="/student/mock-drive">practice coding test</Link> to turn this signal into a Verified skill.</>,
    evidence_linked: <>Pass one check: a <Link className="font-semibold text-brand underline" href="/student/mock-drive">practice test</Link>, a <Link className="font-semibold text-brand underline" href="/student/learning-path">learning task</Link>, or get a mentor&apos;s approval.</>,
    verified: <>Keep it current: check it again before <span className="font-semibold">{fmtDate(data.validUntil)}</span>.</>,
    expired: <>Pass any new check to make it Verified again.</>,
  };

  const activeIdx = STAGES.findIndex(([k]) => k === data.state);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="ST-03 · Skill proof trail"
        title={data.name}
        actions={<span className="flex items-center gap-2"><StateBadge state={data.state} /><ProofBadge level={data.proofLevel} /></span>}
      >
        <p className="text-sm">{data.explanation}</p>
      </PageHeader>

      {/* 4-stage visual pipeline */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STAGES.map(([k, label], idx) => {
          const done = data.state === 'expired' ? false : idx <= activeIdx;
          const current = data.state === k;
          return (
            <div key={k} className={`flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-xs font-semibold ${current ? 'border-brand bg-brand/10 text-brand' : done ? 'border-ink/30 bg-ink text-white' : 'border-line bg-card text-muted'}`}>
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{idx + 1}. {label}</span>
            </div>
          );
        })}
      </div>

      <Notice tone={data.state === 'verified' ? 'success' : 'warn'}>
        <span className="font-semibold">Next step: </span>{next[data.state]}
      </Notice>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Evidence (${data.evidence.length})`}>
          {data.evidence.length === 0 ? <Empty action={<Link className="text-xs font-semibold text-brand underline" href="/student/import">Add evidence →</Link>}>No evidence linked to this skill yet.</Empty> : (
            <ul className="flex flex-col gap-2.5 text-sm">
              {data.evidence.map((e: any) => (
                <li key={e.id} className="rounded-2xl border border-line bg-paper p-3.5">
                  <p className="font-semibold">{e.description}</p>
                  <p className="mt-1 text-xs text-muted">{e.kind.replace('_', ' ')} · {e.source ?? 'import'} · <span className="capitalize">{e.status}</span> · added {fmtDate(e.createdAt)}{e.validUntil ? ` · valid until ${fmtDate(e.validUntil)}` : ''}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Status history">
          {data.history.length === 0 ? <p className="text-sm text-muted">No transitions recorded yet.</p> : (
            <ol className="flex flex-col gap-2.5 text-sm">
              {data.history.map((h: any, i: number) => (
                <li key={i} className="rounded-2xl border border-line/70 bg-paper px-3.5 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{h.from.replace('_', ' ')} → <span className="font-semibold">{h.to.replace('_', ' ')}</span></span>
                    <span className="text-xs text-muted">{fmtDateTime(h.at)}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted">{h.proofLevel ? `${PROOF_LABEL[h.proofLevel]} · ` : ''}{h.reason.replace(/_/g, ' ').toLowerCase()}</p>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
      <Link href="/student/proofs" className="text-sm font-semibold text-brand hover:underline">← Back to all skills</Link>
    </div>
  );
}

function Probe({ id }: { id: string }) {
  const { data, error, reload } = useApi(`/api/v2/student/probes/${id}`);
  const act = useAction();
  const [answer, setAnswer] = useState('');
  const [predict, setPredict] = useState<any>(null);
  const [code, setCode] = useState('');
  const [result, setResult] = useState<any>(null);
  useEffect(() => { if (data && !code) setCode(data.code.split('\n').filter((l: string) => !l.startsWith('//')).join('\n')); }, [data, code]);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const predicted = predict?.passed || (data.predict && data.predict.score >= 6);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Code ownership check · Level 3" title={`Explain your ${data.skill} code`}>
        Three steps on your own code. We pick exact lines from your commit, you explain what they do, and then you modify them while hidden tests run.
      </PageHeader>

      <div className="grid gap-2 sm:grid-cols-3">
        <div className="rounded-2xl border border-ink/25 bg-ink px-3.5 py-2 text-xs font-semibold text-white">1. Inspect committed lines</div>
        <div className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold ${predicted ? 'border-ink/25 bg-ink text-white' : 'border-brand bg-brand/10 text-brand'}`}>2. Explain behavior</div>
        <div className={`rounded-2xl border px-3.5 py-2 text-xs font-semibold ${result?.passed ? 'border-ink/25 bg-ink text-white' : predicted ? 'border-brand bg-brand/10 text-brand' : 'border-line bg-card text-muted'}`}>3. Modify & pass hidden tests</div>
      </div>

      {data.provenance === 'preloaded_demo_snapshot' && <Notice tone="warn">This is sample code for the demo. It was not fetched from GitHub.</Notice>}

      <Card title="1 · The code we picked" actions={<span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${data.anchor.hashVerified ? 'bg-ink text-white' : 'bg-red-600 text-white'}`}>{data.anchor.hashVerified ? 'Commit hash matches ✓' : 'Hash mismatch'}</span>}>
        <p className="mb-3 text-sm text-muted">
          {data.anchor.repository} · <span className="font-mono text-ink">{data.anchor.filePath}</span> (lines {data.anchor.lineStart}–{data.anchor.lineEnd}) · <span className="font-mono text-xs">sha256 {data.anchor.contentHash.slice(0, 16)}…</span>
        </p>
        <CodeBlock code={data.code} />
      </Card>

      <Card title="2 · Explain what it does">
        <p className="mb-3 text-sm font-medium">{data.predictQuestion}</p>
        {predicted ? <Notice tone="success">Answer accepted{predict ? ` (${predict.score}/10)` : ''}. {predict?.missed?.length ? `You could also mention: ${predict.missed.join('; ')}.` : ''}</Notice> : (
          <div className="flex flex-col gap-3">
            <Field label="Your explanation"><textarea className={inputCls} rows={4} value={answer} onChange={e => setAnswer(e.target.value)} placeholder="Explain what inputs, conditions, or state updates these lines handle..." /></Field>
            <div>
              <Button busy={act.busy} disabled={answer.length < 10} onClick={async () => { const r = await act.run(() => api(`/api/v2/student/probes/${id}/predict`, { body: { answer } })); if (r) { setPredict(r); if (r.passed) pushToast('Step 2 passed! Now complete the code edit.'); } }}>Submit answer</Button>
            </div>
            {predict && !predict.passed && <Notice tone="warn">{predict.message} Missed: {predict.missed.join('; ')}</Notice>}
          </div>
        )}
      </Card>

      <Card title="3 · Change the code">
        <p className="mb-3 text-sm font-medium">{data.mutationTask}</p>
        {!predicted ? <Empty>Complete step 2 above to unlock the code editor and hidden tests.</Empty> : (
          <div className="flex flex-col gap-3">
            <CodeEditor label={`Edit ${data.entry}`} value={code} onChange={setCode} />
            <div>
              <Button busy={act.busy} onClick={async () => { const r = await act.run(() => api(`/api/v2/student/probes/${id}/mutate`, { body: { code } })); if (r) { setResult(r); if (r.passed) pushToast('Passed! Level 3 Explained proof awarded.'); reload(); } }}>Run hidden tests</Button>
            </div>
            {result && <Notice tone={result.passed ? 'success' : 'warn'}>{result.message}</Notice>}
            {result && <JudgeResults outcome={result.judge} />}
          </div>
        )}
      </Card>
      <ErrorBox error={act.error} />
      <Link href="/student/proofs" className="text-sm font-semibold text-brand hover:underline">← Back to all skills</Link>
    </div>
  );
}
