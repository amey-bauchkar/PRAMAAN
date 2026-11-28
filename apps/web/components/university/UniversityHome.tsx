'use client';

import Link from 'next/link';
import React from 'react';
import { useApi } from '@/lib/api';
import { Stat } from '../ui';

/** University home: aggregate placement & verification metrics across affiliated colleges. */
export function UniversityHome() {
  const { data } = useApi('/api/v2/university/outcomes');
  const colleges = (data?.colleges ?? []) as any[];
  const totalStudents = colleges.reduce((sum, c) => sum + (Number(c.students) || 0), 0);
  const totalPlaced = colleges.reduce((sum, c) => sum + (Number(c.placed) || 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Affiliated colleges" value={data ? colleges.length : '—'} sub="Totals only · no individual student PII" />
        <Stat label="Total students tracked" value={data ? totalStudents : '—'} sub="Across affiliated campuses" />
        <Stat label="Total placed" value={data ? totalPlaced : '—'} sub={totalStudents > 0 ? `${Math.round((totalPlaced / totalStudents) * 100)}% overall` : undefined} />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Link href="/university/outcomes" className="rounded-2xl border-2 border-accent bg-accent/10 p-5 transition hover:bg-accent/20">
          <p className="text-xs font-semibold uppercase tracking-wider">Cross-college analytics</p>
          <p className="mt-1 font-display text-xl font-semibold">Outcomes Across Colleges</p>
          <p className="mt-1 text-sm text-muted">Compare placement rates, median CTC, and verified skill coverage across colleges.</p>
        </Link>
        <Link href="/university/witness" className="rounded-2xl border border-line bg-card p-5 transition hover:border-brand">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Audit integrity</p>
          <p className="mt-1 font-display text-xl font-semibold">Witness College Ledgers</p>
          <p className="mt-1 text-sm text-muted">Cosign each college’s Merkle placement log to make history tampering detectable.</p>
        </Link>
      </div>
    </div>
  );
}
