'use client';

import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { download, useAction, useApi } from '@/lib/api';
import { BarList, Heatmap } from '../charts';
import { Button, Card, ErrorBox, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';

const fmtKpi = (k: any) => (k.value === null ? '—' : k.unit === '%' ? `${k.value}%` : k.unit === 'days' ? `${k.value} d` : `${k.value}`);

export function Cohort() {
  const { data, error } = useApi('/api/v2/tpo/cohort');
  const iv = useApi('/api/v2/tpo/interventions');
  const act = useAction();
  const [showTable, setShowTable] = useState(false);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading what="Preparing the batch report" />;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow={`AD-01 · ${data.scope}`}
        title="Batch Dashboard"
        actions={
          <>
            <Button kind="secondary" busy={act.busy} onClick={() => act.run(() => download('/api/v2/tpo/cohort/export.csv', 'cohort-report.csv')).then(() => pushToast('Exported cohort CSV.'))}>Export CSV</Button>
            <Button kind="secondary" onClick={() => window.print()}>Print / PDF</Button>
          </>
        }
      >
        {data.cohortSize} students in the 2027 cohort. Every KPI displays its exact numerator, denominator, and formula.
      </PageHeader>
      <ErrorBox error={act.error} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {data.kpis.map((k: any, idx: number) => (
          <Stat
            key={k.key}
            tone={idx < 2 ? 'brand' : 'default'}
            label={k.label}
            value={fmtKpi(k)}
            sub={<>{k.formula}<br /><span className="font-mono text-[11px]">{k.key === 'time_to_shortlist' ? `${k.denominator} drive(s) shortlisted` : `${k.numerator} / ${k.denominator}`}</span></>}
          />
        ))}
      </div>

      <Card
        title="Verified core skills by branch"
        subtitle="Share of students per branch with each skill Verified. Dimmed cells are non-core skills."
        actions={<Button kind="secondary" size="sm" onClick={() => setShowTable(s => !s)}>{showTable ? 'View as heatmap' : 'View as table'}</Button>}
      >
        {showTable ? (
          <Table head={['Skill', ...data.branches]}>
            {data.heatmap.map((r: any) => <tr key={r.slug}><Td className="font-semibold">{r.skill}</Td>{r.cells.map((c: any) => <Td key={c.branch} className="tabular-nums">{c.verified}/{c.total} ({c.percent}%)</Td>)}</tr>)}
          </Table>
        ) : (
          <Heatmap columns={data.branches} rows={data.heatmap.map((r: any) => ({
            label: r.skill,
            cells: r.cells.map((c: any) => ({ column: c.branch, percent: c.percent, dimmed: !c.required, detail: `${r.skill} · ${c.branch}: ${c.verified} of ${c.total} Verified (${c.percent}%)${c.required ? '' : ' · non-core'}` })),
          }))} />
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Practice drive averages (${data.mock.studentsWithAttempt} students)`}>
          <BarList items={Object.entries(data.mock.averages).filter(([, v]) => v !== null).map(([k, v]) => ({ label: k === 'machine_test' ? 'Coding test' : k[0].toUpperCase() + k.slice(1), value: v as number, detail: `Average ${k.replace('_', ' ')}: ${v}%` }))} />
          <p className="mt-5 mb-2 text-xs font-semibold uppercase tracking-wider text-brand">Top weak topics</p>
          <BarList items={data.mock.topWeakTopics.map((t: any) => ({ label: t.topic.replace(/-/g, ' '), value: t.percent, detail: `${t.students} students weak (${t.percent}%)` }))} />
        </Card>

        {data.beforeAfter && (
          <Card title={`Before vs after: ${data.beforeAfter.intervention}`} subtitle={`${data.beforeAfter.branch} practice attempts weak in ${data.beforeAfter.skill}`}>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div className="rounded-2xl border border-line bg-paper p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">Before</p>
                <p className="mt-1 font-display text-3xl tabular-nums">{data.beforeAfter.before.weakPercent ?? '—'}%</p>
                <p className="text-xs text-muted">{data.beforeAfter.before.attempts} attempts</p>
              </div>
              <ArrowRight className="h-5 w-5 text-brand" />
              <div className="rounded-2xl border-2 border-brand/35 bg-brand/[0.05] p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-brand">After workshop</p>
                <p className="mt-1 font-display text-3xl tabular-nums text-brand">{data.beforeAfter.after.weakPercent ?? '—'}%</p>
                <p className="text-xs text-muted">{data.beforeAfter.after.attempts} attempts</p>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted">Same branch and skill compared across pre- and post-intervention periods.</p>
          </Card>
        )}
      </div>

      <Card title="Highest-leverage pre-season workshops" subtitle="Ranked by extra company-drive eligibilities unlocked if the cohort reaches the target level.">
        {!iv.data ? <Loading what="Computing counterfactual interventions" /> : (
          <div className="flex flex-col gap-3">
            <Table head={['Skill', 'Target Proof', 'Students Blocked', 'Extra Drive Eligibilities']}>
              {iv.data.ranking.map((r: any) => (
                <tr key={r.skillId}>
                  <Td className="font-semibold">{r.name}</Td>
                  <Td><span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold">{r.targetProof}</span></Td>
                  <Td className="tabular-nums">{r.studentsAffected}</Td>
                  <Td className="tabular-nums font-semibold text-brand">+{r.eligibilitiesGained}</Td>
                </tr>
              ))}
            </Table>
            <Notice>{iv.data.method}</Notice>
          </div>
        )}
      </Card>
    </div>
  );
}
