'use client';

import React, { useEffect, useState } from 'react';
import { api, useAction, useApi } from '@/lib/api';
import { Button, Card, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';

const DIMS = ['gender', 'category', 'branch', 'college_tier'];

export function Fairness() {
  const drives = useApi('/api/v2/tpo/drives');
  const [driveId, setDriveId] = useState('');
  const [dim, setDim] = useState('gender');
  const report = useApi(driveId ? `/api/v2/tpo/fairness?driveId=${driveId}&dimension=${dim}` : null);
  const act = useAction();
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => { if (drives.data && !driveId) setDriveId(drives.data.drives.find((d: any) => d.status === 'completed')?.id ?? drives.data.drives[0]?.id ?? ''); }, [drives.data, driveId]);

  const r = report.data?.report;
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="AD-10 · Four-fifths benchmark" title="Fairness Check">
        Compares group selection rates at Eligibility, Shortlist, and Offer stages. Ratios below 80% trigger an automatic flag for human review.
      </PageHeader>
      <div className="flex flex-wrap gap-3">
        <Field label="Drive"><select className={inputCls} value={driveId} onChange={e => setDriveId(e.target.value)}>{drives.data?.drives.map((d: any) => <option key={d.id} value={d.id}>{d.title} ({d.status})</option>)}</select></Field>
        <Field label="Compare dimension"><select className={inputCls} value={dim} onChange={e => setDim(e.target.value)}>{DIMS.map(d => <option key={d} value={d}>{d.replace('_', ' ')}</option>)}</select></Field>
      </div>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={report.error ?? act.error} />
      {driveId && !r && <Loading />}
      {r && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {(['eligibility', 'shortlist', 'offer'] as const).map(st => {
              const s = r[st];
              const lbl = st === 'eligibility' ? 'Eligible Stage' : st === 'shortlist' ? 'Shortlist Stage' : 'Offer Stage';
              return (
                <Stat
                  key={st}
                  tone={s.adverseImpactDetected ? 'warn' : 'default'}
                  label={lbl}
                  value={s.adverseImpactDetected ? 'Flagged' : 'Balanced'}
                  sub={s.adverseImpactDetected ? 'At least one group < 0.80 ratio' : 'All visible groups >= 0.80 ratio'}
                />
              );
            })}
          </div>

          {report.data.suppressedGroups.length > 0 && (
            <Notice>Groups with fewer than 5 students are suppressed to protect privacy: <span className="font-semibold">{report.data.suppressedGroups.join(', ')}</span>.</Notice>
          )}

          <div className="grid gap-4 xl:grid-cols-3">
            {(['eligibility', 'shortlist', 'offer'] as const).map(stage => {
              const s = r[stage];
              return (
                <Card
                  key={stage}
                  title={stage === 'eligibility' ? 'Eligible' : stage === 'shortlist' ? 'Shortlisted' : 'Offered'}
                  actions={s.adverseImpactDetected ? <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-[#14162E]">Flag (&lt;80%)</span> : <span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs text-muted">No flag</span>}
                >
                  <Table head={['Group', 'Rate', 'Impact Ratio', 'p-value']}>
                    {Object.values(s.groups).filter((g: any) => !g.isSuppressed).map((g: any) => {
                      const low = g.impactRatio !== null && g.impactRatio < 0.8;
                      return (
                        <tr key={g.groupName}>
                          <Td className="font-medium">{g.groupName}{g.excludedFromComparison ? ' *' : ''}</Td>
                          <Td className="tabular-nums text-xs">{g.eligibleCandidates}/{g.totalCandidates} ({Math.round(g.selectionRate * 100)}%)</Td>
                          <Td className="tabular-nums">
                            {g.impactRatio === null ? '—' : (
                              <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${low ? 'bg-accent/30 text-[#14162E]' : 'text-ink'}`}>{g.impactRatio}</span>
                            )}
                          </Td>
                          <Td className="tabular-nums text-xs text-muted">{g.fisherPValue ?? '—'}</Td>
                        </tr>
                      );
                    })}
                  </Table>
                  {s.notes.map((n: string, i: number) => <p key={i} className="mt-2.5 text-xs text-muted">{n}</p>)}
                </Card>
              );
            })}
          </div>
          <p className="text-xs text-muted">* &ldquo;Prefer not to say&rdquo; counts are shown for transparency and excluded from ratio comparison.</p>

          <Card title="Record human fairness review" subtitle="A flag never blocks a drive automatically — record your human review below.">
            <Field label="Review notes"><input className={inputCls} value={note} onChange={e => setNote(e.target.value)} placeholder="What you inspected and what you decided..." /></Field>
            <div className="mt-3 flex flex-wrap gap-2">
              {(['flagged_for_hearing', 'cleared'] as const).map(st => (
                <Button key={st} kind={st === 'cleared' ? 'secondary' : 'primary'} busy={act.busy} disabled={note.length < 5} onClick={async () => {
                  const stage = (['offer', 'shortlist', 'eligibility'] as const).find(x => r[x].adverseImpactDetected) ?? 'eligibility';
                  if (await act.run(() => api('/api/v2/tpo/fairness/flag', { body: { driveId, dimension: dim, stage, status: st, notes: note, highestSelectionRate: r[stage].highestSelectionRate, groups: r[stage].groups } }))) {
                    setMsg('Fairness review saved in audit log.'); pushToast('Review saved.'); setNote('');
                  }
                }}>{st === 'cleared' ? 'Reviewed · No issue' : 'Flag for committee review'}</Button>
              ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
