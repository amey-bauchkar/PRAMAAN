'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { ArrowRight, Bookmark, Check, Circle, Sparkles } from 'lucide-react';
import { api, lpa, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, FilterTabs, Loading, PageHeader, ProofBadge, pushToast, ResultBadge, StateBadge } from '../ui';

type TargetFilter = 'all' | 'saved' | 'ready' | 'eligible';

export function Targets() {
  const { data, error, reload } = useApi('/api/v2/student/targets');
  const act = useAction();
  const [filter, setFilter] = useState<TargetFilter>('all');

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const roles = data as any[];
  const savedCount = roles.filter(r => r.saved).length;
  const readyCount = roles.filter(r => r.fitPercent >= 50).length;
  const eligibleCount = roles.filter(r => r.eligibilityPreview?.status === 'eligible').length;

  const visible = roles.filter(r => {
    if (filter === 'saved') return r.saved;
    if (filter === 'ready') return r.fitPercent >= 50;
    if (filter === 'eligible') return r.eligibilityPreview?.status === 'eligible';
    return true;
  });

  const toggleSave = async (r: any) => {
    const res = await act.run(() => api(`/api/v2/student/targets/${r.roleId}/toggle`, { method: 'POST' }));
    if (res) {
      pushToast(r.saved ? `Removed ${r.title} from targets.` : `Saved ${r.title} as a target.`);
      reload();
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="ST-04" title="Companies & Skill Gaps">
        Roles hiring at your college, ranked by how many required skills you have proven. Save a role to focus your practice plan on it.
      </PageHeader>
      <ErrorBox error={act.error} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'All roles', count: roles.length },
            { value: 'saved', label: 'Saved targets', count: savedCount },
            { value: 'ready', label: '50%+ match', count: readyCount },
            { value: 'eligible', label: 'Eligible today', count: eligibleCount },
          ]}
        />
        <span className="text-xs text-muted">Showing {visible.length} of {roles.length} roles</span>
      </div>

      {visible.length === 0 ? (
        <Empty action={<Button kind="secondary" size="sm" onClick={() => setFilter('all')}>Show all roles</Button>}>
          No roles match this filter right now.
        </Empty>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {visible.map((r: any) => {
            const metCount = r.required.filter((s: any) => s.met).length;
            const totalReq = r.required.length;
            return (
              <Card
                key={r.roleId}
                className="flex flex-col justify-between"
                title={<span>{r.title}</span>}
                subtitle={<span className="inline-flex flex-wrap items-center gap-2">{r.company}<span className="rounded-full border border-line bg-paper px-2 py-0.5 text-xs font-semibold text-ink">{lpa(r.ctc)}</span></span>}
                actions={
                  <div className="flex items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${r.fitPercent >= 80 ? 'bg-ink text-white' : r.fitPercent >= 50 ? 'border border-brand/35 bg-brand/10 text-brand' : 'border border-line bg-paper text-muted'}`}>
                      {r.fitPercent}% match
                    </span>
                    <button
                      type="button"
                      disabled={act.busy}
                      onClick={() => toggleSave(r)}
                      aria-label={r.saved ? `Remove ${r.title} from targets` : `Save ${r.title} as target`}
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-semibold transition ${r.saved ? 'border-brand bg-brand text-white' : 'border-line bg-paper text-muted hover:border-brand hover:text-brand'}`}
                    >
                      <Bookmark className="h-3.5 w-3.5" fill={r.saved ? 'currentColor' : 'none'} />
                      {r.saved ? 'Target' : 'Save'}
                    </button>
                  </div>
                }
              >
                <div className="flex flex-col gap-4">
                  {/* Skill fit progress */}
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs text-muted">
                      <span>Verified skill fit</span>
                      <span className="tabular-nums font-medium">{metCount} of {totalReq} met</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-line/70">
                      <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${Math.max(4, r.fitPercent)}%` }} />
                    </div>
                  </div>

                  {/* Required skills checklist */}
                  <ul className="divide-y divide-line/60 rounded-2xl border border-line/80 bg-paper px-3.5 py-1 text-sm">
                    {r.required.map((s: any) => (
                      <li key={s.name} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                        <span className="flex items-center gap-2">
                          {s.met
                            ? <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-ink text-white"><Check className="h-3 w-3" /></span>
                            : <Circle className="h-5 w-5 shrink-0 text-line" />}
                          <span className={s.met ? 'font-semibold text-ink' : 'font-medium text-ink'}>{s.name}</span>
                          {s.requiredLevel > 1 && <span className="text-xs text-muted">(Lv {s.requiredLevel})</span>}
                        </span>
                        <span className="flex items-center gap-1.5"><StateBadge state={s.state} /><ProofBadge level={s.proofLevel} /></span>
                      </li>
                    ))}
                  </ul>

                  {/* Highlighted skill gap action box */}
                  {r.gaps.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent bg-accent/15 px-3.5 py-2.5 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#14162E]">
                          <Sparkles className="h-3.5 w-3.5 text-brand" /> What you still need
                        </p>
                        <p className="mt-0.5 text-sm font-medium text-[#14162E]">{r.gaps.join(' · ')}</p>
                      </div>
                      <Link href="/student/proofs" className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-brand shadow-sm hover:bg-brand hover:text-white">
                        Prove skills <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  )}

                  {/* Eligibility footer */}
                  {r.eligibilityPreview && (
                    <div className="border-t border-line pt-3 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted">Today&apos;s eligibility</span>
                        <ResultBadge result={r.eligibilityPreview.status} />
                      </div>
                      {r.eligibilityPreview.failing.length > 0 && (
                        <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-muted">
                          {r.eligibilityPreview.failing.map((f: string, i: number) => <li key={i}>{f}</li>)}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
