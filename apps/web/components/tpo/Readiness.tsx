'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { api, useAction, useApi } from '@/lib/api';
import { Button, Card, ErrorBox, FilterTabs, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';

export function Readiness() {
  const { data, error, reload } = useApi('/api/v2/tpo/readiness');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [branch, setBranch] = useState('ALL');

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const f = data.forecast;
  const branches = ['ALL', ...data.byBranch.map((b: any) => b.branch as string)];
  const list = (data.needsSupport as any[]).filter(s => branch === 'ALL' || s.branch === branch);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="AD-03 · Predictive placement analytics"
        title="Placement Readiness"
        actions={
          <Button busy={act.busy} onClick={async () => {
            const r = await act.run(() => api('/api/v2/tpo/readiness/propose-support', { method: 'POST' }));
            if (r) { const m = `${r.proposed} mentoring proposal(s) queued for approval.`; setMsg(m); pushToast(m); reload(); }
          }}>Propose mentoring</Button>
        }
      >
        {data.note}
      </PageHeader>
      {msg && <Notice tone="success">{msg} <Link className="font-semibold text-brand underline" href="/tpo/proposals">Review in Proposals →</Link></Notice>}
      <ErrorBox error={act.error} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat tone="brand" label="Likely placement readiness" value={`${f.estimatePercent}%`} sub={`Confidence range ${f.lowPercent}–${f.highPercent}%`} />
        <Stat label="At or above target score" value={`${f.readyCount} / ${f.cohortSize}`} sub={`Readiness threshold ${f.threshold} / 100`} />
        <Stat tone="warn" label="Need early support" value={f.cohortSize - f.readyCount} sub="Prioritized for faculty mentoring" />
      </div>

      {/* Transparent formula + range bar */}
      <Card title="Forecast confidence range & transparent weights">
        <div className="mb-3">
          <div className="relative h-3 w-full overflow-hidden rounded-full bg-line/60">
            <div className="absolute top-0 bottom-0 rounded-full bg-brand/30" style={{ left: `${f.lowPercent}%`, width: `${Math.max(2, f.highPercent - f.lowPercent)}%` }} />
            <div className="absolute top-0 bottom-0 w-1 bg-ink" style={{ left: `${f.estimatePercent}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[11px] text-muted tabular-nums">
            <span>0%</span>
            <span>Low: {f.lowPercent}% · Est: <b>{f.estimatePercent}%</b> · High: {f.highPercent}%</span>
            <span>100%</span>
          </div>
        </div>
        <p className="text-xs text-muted">{f.caveat} Formula: 45% verified core skills + 30% latest practice drive + 15% learning tasks + 10% backlogs. Used solely to allocate help early — never auto-rejects anyone.</p>
      </Card>

      <Card title="Readiness by branch">
        <Table head={['Branch', 'Ready Students', 'Estimate', 'Confidence Range']}>
          {data.byBranch.map((b: any) => (
            <tr key={b.branch}>
              <Td className="font-semibold">{b.branch}</Td>
              <Td className="tabular-nums">{b.readyCount}/{b.cohortSize}</Td>
              <Td className="font-semibold tabular-nums">{b.estimatePercent}%</Td>
              <Td className="tabular-nums text-muted">{b.lowPercent}–{b.highPercent}%</Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card
        title={<span className="flex items-center gap-2">Students needing support <span className="inline-flex items-center gap-1 rounded-full bg-ink px-2.5 py-0.5 text-[11px] font-semibold text-white"><Lock className="h-3 w-3" /> Officer-only</span></span>}
        subtitle="Sorted lowest readiness first. Students never see an 'at-risk' label."
        actions={<FilterTabs value={branch} onChange={setBranch} options={branches.map(b => ({ value: b, label: b === 'ALL' ? 'All branches' : b }))} />}
      >
        <Table head={['Student', 'Branch', 'Score', 'Primary Gap Factor', 'Mentor']}>
          {list.map((s: any) => {
            const weak = [...s.factors].sort((a: any, b: any) => a.value - b.value)[0];
            return (
              <tr key={s.studentId}>
                <Td><span className="font-semibold">{s.name}</span><span className="block text-xs text-muted">{s.enrollmentNo}</span></Td>
                <Td>{s.branch}</Td>
                <Td><span className="rounded-full border border-line bg-paper px-2.5 py-0.5 font-semibold tabular-nums">{s.score}</span></Td>
                <Td>
                  <span className="font-medium">{weak.label}:</span> {weak.explanation}
                  {s.missingData.length > 0 && <span className="block text-xs text-muted">{s.missingData.join(' ')}</span>}
                </Td>
                <Td>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${s.mentorAssigned ? 'bg-ink text-white' : 'bg-accent/25 text-[#14162E]'}`}>
                    {s.mentorAssigned ? 'Assigned ✓' : 'Needs mentor'}
                  </span>
                </Td>
              </tr>
            );
          })}
        </Table>
      </Card>
    </div>
  );
}
