'use client';

import React, { useEffect, useState } from 'react';
import { api, useAction, useApi } from '@/lib/api';
import { IssueOffer } from './IssueOffer';
import { Button, Card, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';

const STAGES = ['all', 'applied', 'shortlisted', 'interview_scheduled', 'offered', 'offer_accepted', 'rejected'] as const;

export function Pipeline() {
  const drives = useApi('/api/v2/recruiter/drives');
  const [driveId, setDriveId] = useState('');
  const pipe = useApi(driveId ? `/api/v2/recruiter/pipeline?driveId=${driveId}` : null);
  const act = useAction();
  const [stageFilter, setStageFilter] = useState<string>('all');
  const [fb, setFb] = useState<{ appId: string; name: string; roundKind: string; rating: number; strengths: string; concerns: string; recommendation: string } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => { if (drives.data && !driveId && drives.data.drives[0]) setDriveId(drives.data.drives[0].id); }, [drives.data, driveId]);
  if (drives.error) return <ErrorBox error={drives.error} />;
  if (!drives.data) return <Loading />;

  const list = (pipe.data ?? []) as any[];
  const visible = stageFilter === 'all' ? list : list.filter(a => a.stage === stageFilter);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="BR-19" title="Hiring Stages & Feedback">
        Submit structured round feedback to the placement office and issue cryptographically signed offers to shortlisted candidates.
      </PageHeader>
      <Field label="Drive">
        <select className={inputCls} value={driveId} onChange={e => setDriveId(e.target.value)}>
          {drives.data.drives.map((d: any) => <option key={d.id} value={d.id}>{d.title}</option>)}
        </select>
      </Field>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error ?? pipe.error} />

      {fb && (
        <Card className="border-2 border-brand/35" title={`Add feedback for ${fb.name}`}>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Round">
              <select className={inputCls} value={fb.roundKind} onChange={e => setFb({ ...fb, roundKind: e.target.value })}>
                {['technical_test', 'interview', 'hr'].map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}
              </select>
            </Field>
            <Field label="Rating (1–5)">
              <input className={inputCls} type="number" min={1} max={5} value={fb.rating} onChange={e => setFb({ ...fb, rating: Number(e.target.value) })} />
            </Field>
            <Field label="Recommendation">
              <select className={inputCls} value={fb.recommendation} onChange={e => setFb({ ...fb, recommendation: e.target.value })}>
                {['advance', 'hold', 'reject'].map(r => <option key={r}>{r}</option>)}
              </select>
            </Field>
            <Field label="Strengths"><input className={inputCls} value={fb.strengths} onChange={e => setFb({ ...fb, strengths: e.target.value })} placeholder="Key technical strengths observed" /></Field>
            <Field label="Concerns"><input className={inputCls} value={fb.concerns} onChange={e => setFb({ ...fb, concerns: e.target.value })} placeholder="Areas needing clarity" /></Field>
            <div className="flex items-end gap-2">
              <Button busy={act.busy} onClick={async () => {
                if (await act.run(() => api('/api/v2/recruiter/feedback', { body: { applicationId: fb.appId, roundKind: fb.roundKind, rating: fb.rating, strengths: fb.strengths, concerns: fb.concerns, recommendation: fb.recommendation } }))) {
                  setMsg('Feedback saved.'); pushToast('Feedback saved.'); setFb(null); pipe.reload();
                }
              }}>Save feedback</Button>
              <Button kind="secondary" onClick={() => setFb(null)}>Cancel</Button>
            </div>
          </div>
        </Card>
      )}

      {pipe.data && (
        <>
          <FilterTabs
            value={stageFilter}
            onChange={setStageFilter}
            options={STAGES.map(s => ({
              value: s,
              label: s === 'all' ? 'All' : s.replace(/_/g, ' '),
              count: s === 'all' ? list.length : list.filter(a => a.stage === s).length,
            }))}
          />
          <Card title={`${visible.length} candidate(s)`}>
            {visible.length === 0 ? <Empty>No candidates in this stage.</Empty> : (
              <Table head={['Candidate', 'Branch', 'Stage', 'Feedback', 'Action']}>
                {visible.map((a: any) => (
                  <tr key={a.applicationId}>
                    <Td className="font-semibold">{a.name}</Td>
                    <Td>{a.branch}</Td>
                    <Td><span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold capitalize">{a.stage.replace(/_/g, ' ')}</span></Td>
                    <Td>
                      {a.feedback.length === 0 ? <span className="text-xs text-muted">None yet</span> : (
                        <div className="flex flex-wrap gap-1">
                          {a.feedback.map((f: any, i: number) => (
                            <span key={i} className="rounded-full border border-line bg-paper px-2 py-0.5 text-[11px]">{f.round}: <b>{f.rating}/5</b> · {f.recommendation}</span>
                          ))}
                        </div>
                      )}
                    </Td>
                    <Td>
                      <Button kind="pill" size="sm" onClick={() => setFb({ appId: a.applicationId, name: a.name, roundKind: 'interview', rating: 3, strengths: '', concerns: '', recommendation: 'advance' })}>
                        Add feedback
                      </Button>
                    </Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        </>
      )}

      {driveId && <IssueOffer driveId={driveId} />}
    </div>
  );
}
