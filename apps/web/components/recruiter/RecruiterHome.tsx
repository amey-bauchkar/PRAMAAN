'use client';

import Link from 'next/link';
import React from 'react';
import { lpa, useApi } from '@/lib/api';
import { Stat } from '../ui';

/** Recruiter home: active drives summary + primary candidate evaluation actions. */
export function RecruiterHome() {
  const { data } = useApi('/api/v2/recruiter/drives');
  const drives = (data?.drives ?? []) as any[];

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Approved drives" value={data ? drives.length : '—'} sub="Drives shared with your company" />
        <Stat label="Next drive" value={drives[0]?.title ?? '—'} sub={drives[0] ? lpa(drives[0].ctc) : 'No active drives yet'} />
        <Stat label="Evidence standard" value="L1 – L3" sub="Verified skills replace resume claims" />
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <Link href="/recruiter/search" className="rounded-2xl border-2 border-accent bg-accent/10 p-5 transition hover:bg-accent/20">
          <p className="text-xs font-semibold uppercase tracking-wider">Primary workflow</p>
          <p className="mt-1 font-display text-xl font-semibold">Search verified candidates</p>
          <p className="mt-1 text-sm text-muted">Filter applicants by verified skill, proof level (L1–L3), and freshness — with direct code evidence.</p>
        </Link>
        <Link href="/recruiter/interview-kit" className="rounded-2xl border border-line bg-card p-5 transition hover:border-brand">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">Grounded viva</p>
          <p className="mt-1 font-display text-xl font-semibold">Build a Project Interview Kit</p>
          <p className="mt-1 text-sm text-muted">Inspect a candidate’s GitHub repositories and generate repo-specific technical questions.</p>
        </Link>
      </div>
    </div>
  );
}
