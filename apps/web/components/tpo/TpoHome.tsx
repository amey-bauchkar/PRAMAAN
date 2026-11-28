'use client';

import Link from 'next/link';
import React from 'react';
import { useApi } from '@/lib/api';
import { useMe } from '../WorkspaceShell';
import { Stat } from '../ui';

const OFFICERS = ['officer', 'college_admin', 'dept_coordinator', 'platform_admin'];

/** Placement Office home: live cohort stats + today's pending action queue. */
export function TpoHome() {
  const me = useMe();
  const isOfficer = !!me && OFFICERS.includes(me.role);
  const cohort = useApi(isOfficer ? '/api/v2/tpo/cohort' : null);
  const proposals = useApi(isOfficer ? '/api/v2/tpo/proposals' : null);
  const reviews = useApi('/api/v2/tpo/reviews');

  if (!isOfficer) {
    const pendingReviews = reviews.data?.length ?? 0;
    return (
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Stat label="Pending evidence reviews" value={reviews.data ? pendingReviews : '—'} sub="Lab, hardware & project sign-offs" />
        </div>
        <Link href="/tpo/reviews" className="rounded-2xl border-2 border-accent bg-accent/10 p-5 transition hover:bg-accent/20">
          <p className="text-xs font-semibold uppercase tracking-wider">Your next step</p>
          <p className="mt-1 font-display text-xl font-semibold">
            {pendingReviews > 0 ? `Review ${pendingReviews} student submission${pendingReviews === 1 ? '' : 's'}` : 'Open Evidence Reviews'}
          </p>
          <p className="mt-1 text-sm text-muted">Check student work against the rubric to award Level 3 mentor-approved proof.</p>
        </Link>
      </div>
    );
  }

  if (!cohort.data && !proposals.data && !reviews.data) return null;

  const kpis = (cohort.data?.kpis ?? []) as any[];
  const coverage = kpis.find(k => k.key === 'verified_skill_coverage');
  const placement = kpis.find(k => k.key === 'placement_rate');
  const pendingProposals = (proposals.data?.proposals ?? []).filter((p: any) => p.status === 'pending').length;
  const pendingReviews = reviews.data?.length ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Students in batch" value={cohort.data?.cohortSize ?? '—'} sub={cohort.data?.scope ?? 'Active cohort'} />
        <Stat label="Verified skill coverage" value={coverage?.value != null ? `${coverage.value}%` : '—'} sub={placement?.value != null ? `Placement rate: ${placement.value}%` : undefined} />
        <Stat label="Proposals waiting" value={proposals.data ? pendingProposals : '—'} sub="AI suggestions for approval" />
        <Stat label="Evidence reviews" value={reviews.data ? pendingReviews : '—'} sub="Student work awaiting sign-off" />
      </div>

      {(pendingProposals > 0 || pendingReviews > 0) && (
        <div className="grid gap-3 md:grid-cols-2">
          {pendingProposals > 0 && (
            <Link href="/tpo/proposals" className="rounded-2xl border-2 border-accent bg-accent/10 p-5 transition hover:bg-accent/20">
              <p className="text-xs font-semibold uppercase tracking-wider">Needs your approval</p>
              <p className="mt-1 font-display text-xl font-semibold">{pendingProposals} AI proposal{pendingProposals === 1 ? '' : 's'} waiting</p>
              <p className="mt-1 text-sm text-muted">Review suggested schedules, skill-gap alerts and mentoring drafts before anything takes effect.</p>
            </Link>
          )}
          {pendingReviews > 0 && (
            <Link href="/tpo/reviews" className="rounded-2xl border border-line bg-card p-5 transition hover:border-brand">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">Mentor queue</p>
              <p className="mt-1 font-display text-xl font-semibold">{pendingReviews} evidence submission{pendingReviews === 1 ? '' : 's'} waiting</p>
              <p className="mt-1 text-sm text-muted">Approve lab, project or certificate submissions against the rubric.</p>
            </Link>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <Link href="/tpo/drives" className="btn-brand px-4 py-2 text-sm font-medium">Drives & Calendar</Link>
        <Link href="/tpo/rules" className="rounded-[14px] border border-line bg-card px-4 py-2 text-sm font-medium hover:border-brand">Eligibility Rules</Link>
        <Link href="/tpo/fairness" className="rounded-[14px] border border-line bg-card px-4 py-2 text-sm font-medium hover:border-brand">Fairness Check</Link>
        <Link href="/tpo/accreditation" className="rounded-[14px] border border-line bg-card px-4 py-2 text-sm font-medium hover:border-brand">NAAC / NIRF Export</Link>
      </div>
    </div>
  );
}
