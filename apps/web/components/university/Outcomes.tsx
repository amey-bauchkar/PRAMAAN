'use client';

import React from 'react';
import { Lock } from 'lucide-react';
import { fmtInr, useApi } from '@/lib/api';
import { BarList } from '../charts';
import { Card, ErrorBox, Loading, Notice, PageHeader, Stat, Table, Td } from '../ui';

export function Outcomes() {
  const { data, error } = useApi('/api/v2/university/outcomes');
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const cols = data.colleges as any[];
  const totalStudents = cols.reduce((s, c) => s + (Number(c.students) || 0), 0);
  const totalPlaced = cols.reduce((s, c) => s + (Number(c.placed) || 0), 0);
  const avgPlacedPct = totalStudents > 0 ? Math.round((totalPlaced / totalStudents) * 100) : 0;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="AD-12 · University"
        title="Outcomes Across Colleges"
        actions={<span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white"><Lock className="h-3 w-3" /> Aggregate totals only</span>}
      >
        {data.note}
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Affiliated colleges" value={cols.length} sub="Strict per-college tenant isolation" />
        <Stat label="Total graduating students" value={totalStudents} sub="Zero individual PII shared upward" />
        <Stat tone="brand" label="Aggregate placed rate" value={`${avgPlacedPct}%`} sub={`${totalPlaced} placed overall`} />
      </div>

      <Card title="Campus-by-campus breakdown">
        <Table head={['College', 'Tier', 'Students', 'Placed', 'Placed %', 'Median CTC', 'Students with >=1 Verified skill']}>
          {cols.map((c: any) => (
            <tr key={c.id}>
              <Td className="font-semibold">{c.name}</Td>
              <Td>{c.tier ?? '—'}</Td>
              <Td className="tabular-nums">{c.students}</Td>
              <Td className="tabular-nums">{c.placed}</Td>
              <Td className="font-semibold tabular-nums">{c.placedPercent}%</Td>
              <Td className="tabular-nums">{fmtInr(c.medianCtc)}</Td>
              <Td className="tabular-nums">{c.studentsWithVerifiedSkill} <span className="text-muted">({c.verifiedCoveragePercent}%)</span></Td>
            </tr>
          ))}
        </Table>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Placement rate comparison"><BarList items={cols.map((c: any) => ({ label: c.name, value: c.placedPercent }))} /></Card>
        <Card title="Verified skill coverage"><BarList items={cols.map((c: any) => ({ label: c.name, value: c.verifiedCoveragePercent }))} /></Card>
      </div>
      <Notice>Each college&apos;s placement office inspects fairness on its own drives. The university never receives individual student records.</Notice>
    </div>
  );
}
