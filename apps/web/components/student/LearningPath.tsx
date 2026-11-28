'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Clock, Code2, UserCheck } from 'lucide-react';
import { api, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast } from '../ui';
import { CodeEditor, JudgeResults } from '../code';

export function LearningPath() {
  const item = useSearchParams().get('item');
  return item ? <Task id={item} /> : <Path />;
}

const STATUS_BADGE: Record<string, [string, string]> = {
  passed: ['Passed ✓', 'bg-ink text-white'],
  failed: ['Try again', 'border border-red-600/60 bg-red-600/5 text-red-700'],
  submitted: ['In review', 'bg-accent text-[#14162E]'],
  todo: ['To do', 'border border-line bg-paper text-muted'],
};

function Path() {
  const { data, error, reload, setData } = useApi('/api/v2/student/learning-path');
  const act = useAction();
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const p = data.path;
  const generate = async () => {
    const r = await act.run(() => api('/api/v2/student/learning-path/generate', { body: {} }));
    if (r) { setData(r); pushToast('Learning plan updated with your latest gaps & test results.'); }
  };

  const items = (p?.items ?? []) as any[];
  const passedCount = items.filter(it => it.status === 'passed').length;
  const pct = items.length ? Math.round((passedCount / items.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="ST-06"
        title="Learning Plan"
        actions={<Button kind={p ? 'secondary' : 'primary'} busy={act.busy} onClick={generate}>{p ? 'Update with latest results' : 'Build my plan'}</Button>}
      >
        Tasks prioritized from your practice drive report and blocked company drives. Passing a task emits real evidence to your profile.
      </PageHeader>
      <ErrorBox error={act.error} />

      {!p ? (
        <Empty action={<Button busy={act.busy} onClick={generate}>Build my learning plan</Button>}>
          No plan generated yet. Take a Practice Drive first or generate a plan from your current skill gaps.
        </Empty>
      ) : (
        <>
          <Card title="Plan progress" actions={<span className="font-display text-2xl font-medium tabular-nums">{passedCount}/{items.length} <span className="text-xs text-muted">passed</span></span>}>
            <div className="h-2 w-full overflow-hidden rounded-full bg-line/70">
              <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.max(4, pct)}%` }} />
            </div>
            {(p.rationale?.topActions?.length > 0 || p.rationale?.weakTopics?.length > 0) && (
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                {(p.rationale?.topActions ?? []).map((a: string) => <span key={a} className="rounded-full border border-brand/25 bg-brand/5 px-2.5 py-0.5 font-semibold text-brand">{a}</span>)}
                {(p.rationale?.weakTopics ?? []).map((w: string) => <span key={w} className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-muted">Weak topic: {w}</span>)}
              </div>
            )}
          </Card>

          {p.retakeUnlocked && (
            <Notice tone="success">
              You have passed at least half your tasks! <Link className="font-semibold text-brand underline" href="/student/mock-drive">Retake the Practice Drive →</Link> to lock in higher proof levels.
            </Notice>
          )}

          <ol className="flex flex-col gap-3">
            {items.map((it: any) => {
              const [badgeText, badgeCls] = STATUS_BADGE[it.status] ?? STATUS_BADGE.todo;
              return (
                <li key={it.id}>
                  <Link href={`/student/learning-path?item=${it.id}`} className="group flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-card p-5 transition hover:border-brand">
                    <div className="flex min-w-0 flex-1 items-start gap-4">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-line bg-paper font-display text-sm font-semibold text-ink">
                        {String(it.position).padStart(2, '0')}
                      </span>
                      <div className="min-w-0">
                        <p className="font-display text-lg font-medium group-hover:text-brand">{it.title}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span className="rounded-full border border-line bg-paper px-2 py-0.5 font-semibold text-ink">{it.skill} → {it.target_proof}</span>
                          <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> ~{it.estHours} h</span>
                          <span className="inline-flex items-center gap-1">{it.kind === 'coding' ? <><Code2 className="h-3 w-3" /> Auto-checked</> : <><UserCheck className="h-3 w-3" /> Mentor review</>}</span>
                        </div>
                        <p className="mt-2 text-sm text-muted">{it.reason}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-xs font-semibold ${badgeCls}`}>{badgeText}</span>
                      <ArrowRight className="h-4 w-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-brand" />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        </>
      )}
      {act.busy ? null : <button className="sr-only" onClick={reload}>Refresh</button>}
    </div>
  );
}

function Task({ id }: { id: string }) {
  const { data, error, reload } = useApi(`/api/v2/student/learning-path/items/${id}`);
  const act = useAction();
  const [code, setCode] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [result, setResult] = useState<any>(null);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const src = code ?? data.problem?.starter ?? '';
  const submit = async (body: unknown) => {
    const r = await act.run(() => api(`/api/v2/student/learning-path/items/${id}/submit`, { body }));
    if (r) { setResult(r); pushToast(r.message ?? 'Submission saved.', r.status === 'passed' ? 'success' : 'warn'); reload(); }
  };
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow={`Learning task · ${data.skill} → ${data.targetProof}`} title={data.title}>{data.description}</PageHeader>
      <Notice>{data.reason}</Notice>
      {data.status === 'passed' && <Notice tone="success"><span className="inline-flex items-center gap-1.5 font-semibold"><CheckCircle2 className="h-4 w-4" /> Passed!</span> This proof is now live on your profile.</Notice>}
      {data.problem ? (
        <Card title={data.problem.title} actions={<span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold uppercase">{data.problem.language}</span>}>
          <p className="mb-3 text-sm">{data.problem.statement}</p>
          {data.problem.schema && <pre className="mb-3 overflow-x-auto rounded-2xl border border-line bg-paper p-3 text-xs">{data.problem.schema}</pre>}
          <CodeEditor label={data.problem.language === 'sql' ? 'Your query' : 'Your code'} value={src} onChange={setCode} />
          <div className="mt-3"><Button busy={act.busy} onClick={() => submit({ code: src })}>Submit for checking</Button></div>
        </Card>
      ) : (
        <Card title="Submit your work for mentor review">
          <Field label="Link to your work (repository, document, or folder)"><input className={inputCls} type="url" value={link} onChange={e => setLink(e.target.value)} placeholder="https://" /></Field>
          <div className="mt-3"><Button busy={act.busy} disabled={!link.startsWith('http')} onClick={() => submit({ link })}>Send to mentor</Button></div>
        </Card>
      )}
      <ErrorBox error={act.error} />
      {result && <Notice tone={result.status === 'passed' ? 'success' : 'warn'}>{result.message}</Notice>}
      {result?.judge && <JudgeResults outcome={result.judge} />}
      <Link href="/student/learning-path" className="text-sm font-semibold text-brand hover:underline">← Back to my plan</Link>
    </div>
  );
}
