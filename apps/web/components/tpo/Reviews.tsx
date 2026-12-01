'use client';

import React, { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast } from '../ui';
import { MockReviews } from './MockReviews';

const DIMENSIONS = ['correctness', 'reasoning', 'communication'];
const LEVEL_LABELS = ['1 · Novice', '2 · Competent', '3 · Proficient'];

export function Reviews() {
  const { data, error, reload } = useApi('/api/v2/tpo/reviews');
  const act = useAction();
  const [tab, setTab] = useState<'evidence' | 'interviews'>('evidence');
  const [open, setOpen] = useState<string | null>(null);
  const [scores, setScores] = useState<Record<string, number>>({ correctness: 2, reasoning: 2, communication: 2 });
  const [scope, setScope] = useState('');
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<{ text: string; tone?: 'success' | 'warn' } | null>(null);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const decide = async (id: string, decision: 'attest' | 'accept' | 'reject') => {
    const r = await act.run(() => api(`/api/v2/tpo/reviews/${id}/decide`, { body: { decision, rubricScores: scores, scope, note } }));
    if (r) {
      const tone = decision === 'reject' || r.verified === false ? 'warn' : 'success';
      setMsg({ text: r.message, tone }); pushToast(r.message, tone);
      setOpen(null); setScope(''); setNote(''); reload();
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="ST-02 · Faculty Mentor" title="Evidence Reviews">
        Approve lab, hardware, certificate, and project submissions against the 3-part rubric to award Level 3 Mentor-Approved proof.
      </PageHeader>
      {msg && <Notice tone={msg.tone ?? 'success'}>{msg.text}</Notice>}
      <ErrorBox error={act.error} />

      <FilterTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'evidence', label: 'Lab, Project & Cert Submissions', count: data.length },
          { value: 'interviews', label: 'Mock Interview Reviews' },
        ]}
      />

      {tab === 'evidence' && (
        data.length === 0 ? <Empty>No student submissions waiting for review right now.</Empty> : (
          <div className="flex flex-col gap-4">
            {data.map((e: any) => (
              <Card
                key={e.id}
                title={<span>{e.skill ?? 'Skill'} · {e.full_name}</span>}
                subtitle={<span>{e.enrollment_no} · Submitted {fmtDate(e.createdAt)}</span>}
                actions={open !== e.id ? <Button size="sm" kind="secondary" onClick={() => setOpen(e.id)}>Start rubric review</Button> : undefined}
              >
                <p className="text-sm">{e.description}</p>
                {e.link && (
                  <p className="mt-2">
                    <a className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold text-brand hover:border-brand" href={e.link} target="_blank" rel="noreferrer noopener">
                      Open submitted work <ExternalLink className="h-3 w-3" />
                    </a>
                  </p>
                )}
                {open === e.id && (
                  <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-line bg-paper p-4">
                    <div className="grid gap-3 md:grid-cols-3">
                      {DIMENSIONS.map(d => (
                        <div key={d} className="flex flex-col gap-1.5">
                          <span className="text-xs font-semibold capitalize">{d}</span>
                          <div className="flex flex-col gap-1">
                            {[1, 2, 3].map(n => (
                              <button
                                key={n}
                                type="button"
                                onClick={() => setScores({ ...scores, [d]: n })}
                                className={`rounded-xl border px-3 py-1.5 text-left text-xs font-semibold transition ${scores[d] === n ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted hover:border-brand'}`}
                              >
                                {LEVEL_LABELS[n - 1]}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                    <Field label="What you checked (printed on certificate)">
                      <input className={inputCls} value={scope} onChange={ev => setScope(ev.target.value)} placeholder="e.g. Demonstrated working PLC ladder logic in lab 3" />
                    </Field>
                    <Field label="Note to the student">
                      <input className={inputCls} value={note} onChange={ev => setNote(ev.target.value)} placeholder="Feedback or rejection reason..." />
                    </Field>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                      <span className="text-xs text-muted">Average rubric score must be &ge; 2.0 to award Level 3 Verified proof.</span>
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" busy={act.busy} disabled={scope.length < 10} onClick={() => decide(e.id, 'attest')}>Approve (Level 3)</Button>
                        <Button size="sm" kind="secondary" busy={act.busy} onClick={() => decide(e.id, 'accept')}>Accept as evidence only</Button>
                        <Button size="sm" kind="danger" busy={act.busy} disabled={note.length < 5} onClick={() => decide(e.id, 'reject')}>Reject</Button>
                        <Button size="sm" kind="ghost" onClick={() => setOpen(null)}>Cancel</Button>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            ))}
          </div>
        )
      )}

      {tab === 'interviews' && <MockReviews />}
    </div>
  );
}
