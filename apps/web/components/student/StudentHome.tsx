'use client';

import Link from 'next/link';
import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useApi } from '@/lib/api';
import { Stat } from '../ui';

/** Student home: four key numbers, verified-skill progress, and the best next step. */
export function StudentHome() {
  const profile = useApi('/api/v2/student/profile');
  const drives = useApi('/api/v2/student/drives');
  if (!profile.data || !drives.data) return null;
  const skills = profile.data.skills as any[];
  const verifiedCount = skills.filter(s => s.state === 'verified').length;
  const claimedCount = skills.filter(s => s.state === 'claimed').length;
  const expiringCount = skills.filter(s => s.expiresSoon).length;
  const pct = skills.length ? Math.round((verifiedCount / skills.length) * 100) : 0;
  const top = drives.data.proofPath.actions[0];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-card px-5 py-4">
        <div>
          <p className="text-sm text-muted">Welcome back, <span className="font-semibold text-ink">{profile.data.student.name}</span></p>
          <p className="mt-0.5 text-xs text-muted">{profile.data.student.department} · Batch of {profile.data.student.graduatingYear}</p>
        </div>
        <div className="w-full sm:w-64">
          <div className="mb-1 flex justify-between text-xs">
            <span className="font-semibold text-muted">Profile proof progress</span>
            <span className="font-semibold tabular-nums text-ink">{verifiedCount}/{skills.length} ({pct}%)</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-line/70">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.max(4, pct)}%` }} />
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Verified skills" value={verifiedCount} sub={`of ${skills.length} on your profile`} tone="brand" />
        <Stat label="Needs proof" value={claimedCount} sub="Added without verified proof yet" />
        <Stat label="Drives eligible now" value={`${drives.data.proofPath.eligibleNow} / ${drives.data.proofPath.total}`} sub="Updated on every rule publish" />
        <Stat label="Expiring in 60 days" value={expiringCount} tone={expiringCount > 0 ? 'warn' : 'default'} sub={expiringCount > 0 ? 'Re-check soon to keep Verified' : 'All proofs fresh'} />
      </div>

      {top && (
        <Link href="/student/drives" className="group flex flex-wrap items-center justify-between gap-4 rounded-3xl border-2 border-accent bg-accent/15 p-5 transition hover:bg-accent/25">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Fastest unlock · Proof Path</p>
            <p className="mt-1 font-display text-2xl font-medium">Prove {top.name} ({String(top.targetProof).replace(/^L/, 'Level ')}) to unlock {top.unlocksCount} more drive{top.unlocksCount === 1 ? '' : 's'}</p>
            <p className="mt-1 text-sm text-muted">Unlocks: {top.drives.join(', ')}</p>
          </div>
          <span className="btn-brand inline-flex shrink-0 items-center gap-1.5 px-4 py-2.5 text-sm font-medium">
            See drives & plan <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}
    </div>
  );
}
