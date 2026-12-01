'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import React, { useState } from 'react';
import { api, fmtInr, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';

const NEXT: Record<string, string[]> = {
  applied: ['shortlisted', 'rejected'],
  assessment: ['shortlisted', 'rejected'],
  shortlisted: ['interview_scheduled', 'offered', 'rejected'],
  interview_scheduled: ['offered', 'rejected'],
};

const STAGE_LABEL: Record<string, string> = {
  applied: 'Applied',
  assessment: 'Assessment',
  shortlisted: 'Shortlisted',
  interview_scheduled: 'Interview',
  offered: 'Offered',
  offer_accepted: 'Offer accepted',
  offer_declined: 'Offer declined',
  rejected: 'Rejected',
  withdrawn: 'Withdrawn',
};

export function Applications() {
  const router = useRouter();
  const driveId = useSearchParams().get('drive');
  const drives = useApi('/api/v2/tpo/drives');
  const apps = useApi(driveId ? `/api/v2/tpo/applications?driveId=${driveId}` : null);
  const act = useAction();
  const [offerFor, setOfferFor] = useState<string | null>(null);
  const [ctc, setCtc] = useState('');
  const [stageTab, setStageTab] = useState<string>('all');
  const [msg, setMsg] = useState<string | null>(null);

  const move = async (id: string, stage: string, amount?: number) => {
    const r = await act.run(() => api(`/api/v2/tpo/applications/${id}/stage`, { body: { stage, ctcInr: amount } }));
    if (r) {
      const m = `Moved candidate to ${STAGE_LABEL[stage] ?? stage}.`;
      setMsg(m); pushToast(m); setOfferFor(null); setCtc(''); apps.reload();
    }
  };

  const list = (apps.data ?? []) as any[];
  const countOf = (st: string) => list.filter(a => a.stage === st).length;
  const visible = stageTab === 'all' ? list : list.filter(a => a.stage === stageTab);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="BR-19" title="Shortlists & Offers">
        Every stage transition is recorded immutably. Recruiter shortlist requests appear in Proposals for your approval first.
      </PageHeader>
      <Field label="Drive">
        <select className={inputCls} value={driveId ?? ''} onChange={e => router.push(`/tpo/applications?drive=${e.target.value}`)}>
          <option value="">Choose a drive…</option>
          {drives.data?.drives.map((d: any) => <option key={d.id} value={d.id}>{d.title} · {d.company} ({d.applications} applications)</option>)}
        </select>
      </Field>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error ?? apps.error} />

      {driveId && (!apps.data ? <Loading /> : (
        <>
          <FilterTabs
            value={stageTab}
            onChange={setStageTab}
            options={[
              { value: 'all', label: 'All', count: list.length },
              ...Object.entries(STAGE_LABEL).map(([k, lbl]) => ({ value: k, label: lbl, count: countOf(k) })),
            ]}
          />

          <Card title={`${visible.length} application(s)`}>
            {visible.length === 0 ? <Empty>No candidates in this stage.</Empty> : (
              <Table head={['Student', 'Branch', 'Stage', 'Offer', 'Actions']}>
                {visible.map((a: any) => {
                  const nextStages = NEXT[a.stage] ?? [];
                  return (
                    <tr key={a.id}>
                      <Td><span className="font-semibold">{a.name}</span><span className="block text-xs text-muted">{a.enrollmentNo}</span></Td>
                      <Td>{a.branch}</Td>
                      <Td><span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold">{STAGE_LABEL[a.stage] ?? a.stage}</span></Td>
                      <Td>{a.offer ? <span className="font-medium">{fmtInr(a.offer.ctc)} · <span className="capitalize text-muted">{a.offer.status}</span></span> : '—'}</Td>
                      <Td>
                        {offerFor === a.id ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input aria-label="CTC in INR" className={`${inputCls} w-28 py-1 text-xs`} placeholder="CTC ₹ (e.g. 600000)" value={ctc} onChange={e => setCtc(e.target.value)} />
                            <Button size="sm" busy={act.busy} disabled={!(Number(ctc) > 0)} onClick={() => move(a.id, 'offered', Number(ctc))}>Send offer</Button>
                            <Button kind="secondary" size="sm" onClick={() => setOfferFor(null)}>Cancel</Button>
                          </div>
                        ) : (
                          <span className="flex flex-wrap items-center gap-1.5">
                            {nextStages.map(s => (
                              <Button
                                key={s}
                                kind={s === 'rejected' ? 'danger' : s === 'offered' ? 'pill' : 'secondary'}
                                size="sm"
                                busy={act.busy}
                                onClick={() => (s === 'offered' ? (setOfferFor(a.id), setCtc('')) : move(a.id, s))}
                              >
                                {s === 'offered' ? 'Make offer' : STAGE_LABEL[s] ?? s}
                              </Button>
                            ))}
                          </span>
                        )}
                      </Td>
                    </tr>
                  );
                })}
              </Table>
            )}
          </Card>
        </>
      ))}
    </div>
  );
}
