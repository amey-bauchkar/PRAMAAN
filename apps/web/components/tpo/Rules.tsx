'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { api, fmtDate, fmtDateTime, useAction, useApi } from '@/lib/api';
import { Button, Card, CheckLine, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';

export function Rules() {
  const router = useRouter();
  const driveId = useSearchParams().get('drive');
  const drives = useApi('/api/v2/tpo/drives');
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="AD-07" title="Eligibility Rules & Appeals">
        Configure rules per drive, simulate publish-time fairness before excluding anyone, and decide student appeals with an auditable record.
      </PageHeader>
      <Field label="Drive">
        <select className={inputCls} value={driveId ?? ''} onChange={e => router.push(`/tpo/rules?drive=${e.target.value}`)}>
          <option value="">Choose a drive…</option>
          {drives.data?.drives.map((d: any) => <option key={d.id} value={d.id}>{d.title} · {d.company}</option>)}
        </select>
      </Field>
      {driveId && <RuleEditor driveId={driveId} key={driveId} />}
      <Appeals />
    </div>
  );
}

const emptySkill = { skillId: '', name: '', minLevel: 1, minProof: 'L1' };

function RuleEditor({ driveId }: { driveId: string }) {
  const { data, error, reload } = useApi(`/api/v2/tpo/drives/${driveId}/rules`);
  const act = useAction();
  const [rules, setRules] = useState<any>(null);
  const [branchText, setBranchText] = useState('');
  const [preview, setPreview] = useState<any>(null);
  const [repair, setRepair] = useState<any>(null);
  const [rationale, setRationale] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data && !rules) {
      const next = structuredClone(data.versions[0]?.rules ?? { academics: {}, backlogs: {}, branches: [], graduatingYears: [2027], skills: [], policy: {} });
      setRules(next);
      setBranchText((next.branches ?? []).join(', '));
    }
  }, [data, rules]);
  if (error) return <ErrorBox error={error} />;
  if (!data || !rules) return <Loading />;

  const num = (v: string) => (v === '' ? undefined : Number(v));
  const set = (path: string[], v: any) => { const r = structuredClone(rules); let o = r; for (const k of path.slice(0, -1)) o = o[k] ??= {}; if (v === undefined) delete o[path.at(-1)!]; else o[path.at(-1)!] = v; setRules(r); setPreview(null); };
  const runPreview = async () => { const r = await act.run(() => api(`/api/v2/tpo/drives/${driveId}/rules/preview`, { body: { rules } })); if (r) { setPreview(r); setRepair(null); } };
  const findRepair = async () => { const r = await act.run(() => api(`/api/v2/tpo/drives/${driveId}/rules/repair`, { body: { rules } })); if (r) setRepair(r); };
  const applyRepair = async (opt: any) => {
    setRules(structuredClone(opt.rules));
    setBranchText((opt.rules.branches ?? []).join(', '));
    setRepair(null);
    setRationale(`Fairer alternative: ${opt.description.join('; ')}`);
    const r = await act.run(() => api(`/api/v2/tpo/drives/${driveId}/rules/preview`, { body: { rules: opt.rules } }));
    if (r) { setPreview(r); pushToast('Applied fairer rule alternative.'); }
  };
  const publish = async () => {
    const r = await act.run(() => api(`/api/v2/tpo/drives/${driveId}/rules/publish`, { body: { rules, rationale } }));
    if (r) {
      const m = `Version ${r.versionNo} saved: ${r.eligible} eligible, ${r.ineligible} not eligible, ${r.needsReview} need review. ${r.note}`;
      setMsg(m); pushToast(`Rule v${r.versionNo} published.`); setRationale(''); setPreview(null); reload();
    }
  };
  const publishDecisions = async () => {
    const r = await act.run(() => api(`/api/v2/tpo/drives/${driveId}/decisions/publish`, { method: 'POST' }));
    if (r) { const m = `Published to students: ${r.eligible} eligible.`; setMsg(m); pushToast(m); reload(); }
  };
  const adverse = preview ? Object.entries(preview.fairness).filter(([, v]: any) => v.adverseImpactDetected) : [];

  return (
    <>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />
      <Card
        title={`${data.drive.title} · ${data.drive.company}`}
        actions={!data.drive.published && data.drive.currentVersionId
          ? <Button busy={act.busy} onClick={publishDecisions}>Publish decisions to students</Button>
          : <span className={`rounded-full px-3 py-1 text-xs font-semibold ${data.drive.published ? 'bg-ink text-white' : 'border border-line text-muted'}`}>{data.drive.published ? 'Decisions published ✓' : 'Draft'}</span>}
      >
        <div className="flex flex-col gap-5">
          {/* Group 1: Academics */}
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-brand">1. Academic cutoffs</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Min CGPA"><input className={inputCls} type="number" step="0.1" value={rules.academics?.minCgpa ?? ''} onChange={e => set(['academics', 'minCgpa'], num(e.target.value))} /></Field>
              <Field label="Min 10th %"><input className={inputCls} type="number" value={rules.academics?.minTenthPct ?? ''} onChange={e => set(['academics', 'minTenthPct'], num(e.target.value))} /></Field>
              <Field label="Min 12th / diploma %"><input className={inputCls} type="number" value={rules.academics?.minTwelfthOrDiplomaPct ?? ''} onChange={e => set(['academics', 'minTwelfthOrDiplomaPct'], num(e.target.value))} /></Field>
              <Field label="Max gap years"><input className={inputCls} type="number" value={rules.academics?.maxGapYears ?? ''} onChange={e => set(['academics', 'maxGapYears'], num(e.target.value))} /></Field>
            </div>
          </div>

          {/* Group 2: Backlogs & Policy */}
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-brand">2. Backlogs, branches &amp; offer policy</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Max current backlogs"><input className={inputCls} type="number" value={rules.backlogs?.maxActive ?? ''} onChange={e => set(['backlogs', 'maxActive'], num(e.target.value))} /></Field>
              <Field label="Max past backlogs"><input className={inputCls} type="number" value={rules.backlogs?.maxHistory ?? ''} onChange={e => set(['backlogs', 'maxHistory'], num(e.target.value))} /></Field>
              <Field label="Eligible branches"><input className={inputCls} value={branchText} onChange={e => { setBranchText(e.target.value); set(['branches'], e.target.value.split(',').map((s: string) => s.trim()).filter(Boolean)); }} placeholder="CSE, IT, ENTC" /></Field>
              <Field label="Max offers already held"><input className={inputCls} type="number" value={rules.policy?.maxOffersHeld ?? ''} onChange={e => set(['policy', 'maxOffersHeld'], num(e.target.value))} /></Field>
            </div>
          </div>

          {/* Group 3: Verified Skills */}
          <div className="rounded-2xl border border-line bg-paper p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">3. Required skills (must be Verified)</p>
              <Button kind="pill" size="sm" onClick={() => set(['skills'], [...rules.skills, { ...emptySkill }])}>+ Add required skill</Button>
            </div>
            {rules.skills.length === 0 ? <p className="text-xs text-muted">No required skills configured yet.</p> : (
              <ul className="flex flex-col gap-2">
                {rules.skills.map((s: any, i: number) => (
                  <li key={i} className="grid gap-2 rounded-xl border border-line/70 bg-white p-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
                    <select aria-label="Skill" className={inputCls} value={s.skillId} onChange={e => { const k = data.skills.find((x: any) => x.id === e.target.value); if (!k) return; const sk = [...rules.skills]; sk[i] = { ...s, skillId: k.id, name: k.name }; set(['skills'], sk); }}>
                      <option value="">Choose…</option>{data.skills.map((k: any) => <option key={k.id} value={k.id}>{k.name}</option>)}
                    </select>
                    <select aria-label="Minimum skill level" className={inputCls} value={s.minLevel} onChange={e => { const sk = [...rules.skills]; sk[i] = { ...s, minLevel: Number(e.target.value) }; set(['skills'], sk); }}>{[1, 2, 3].map(l => <option key={l} value={l}>Level {l}</option>)}</select>
                    <select aria-label="Minimum proof" className={inputCls} value={s.minProof} onChange={e => { const sk = [...rules.skills]; sk[i] = { ...s, minProof: e.target.value }; set(['skills'], sk); }}>{['L1', 'L2', 'L3'].map(l => <option key={l} value={l}>Proof {l} or higher</option>)}</select>
                    <Button kind="secondary" size="sm" onClick={() => set(['skills'], rules.skills.filter((_: any, j: number) => j !== i))}>Remove</Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button kind="secondary" busy={act.busy} onClick={runPreview}>Preview who qualifies &amp; check fairness</Button>
          </div>

          {preview && (
            <div className="flex flex-col gap-4 rounded-2xl border-2 border-line bg-paper p-4">
              <Notice tone={adverse.length ? 'warn' : 'success'}>
                With these rules, <span className="font-semibold">{preview.eligible} of {preview.population}</span> students qualify (currently {preview.currentlyEligible}: <span className="font-semibold">{preview.gained} gain, {preview.lost} lose</span> eligibility).{' '}
                {adverse.length ? `Fairness flag (<80% impact ratio) in: ${adverse.map(([k]) => k.replace('_', ' ')).join(', ')}. About ${preview.shortfall} more student(s) from the lowest group would clear the benchmark.` : Object.keys(preview.fairness).length === 0 ? 'Fairness check skipped (fewer than 20 candidates in compared groups).' : 'Passes 4/5ths fairness check across all groups.'}
                <span className="mt-1 block text-xs text-muted">{preview.populationNote}</span>
              </Notice>

              {adverse.length > 0 && (
                <div className="rounded-2xl border border-accent bg-accent/15 p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p><span className="font-semibold">Fairness repair assistant:</span> finds smallest threshold adjustments that close the disparity without removing required skills.</p>
                    <Button size="sm" busy={act.busy} onClick={findRepair}>Find a fairer rule</Button>
                  </div>
                  {repair && (
                    <div className="mt-3 flex flex-col gap-2">
                      <p className="text-xs text-muted">Evaluated {repair.searched} alternatives. {repair.note}</p>
                      {repair.options.length === 0 ? <p className="text-sm">No small adjustment closes the gap — review whether each cutoff is strictly required.</p> : (
                        <ul className="flex flex-col gap-2">
                          {repair.options.map((o: any, i: number) => (
                            <li key={i} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-line bg-white p-3">
                              <div>
                                <ul className="list-disc pl-5 font-medium">{o.description.map((d: string) => <li key={d}>{d}</li>)}</ul>
                                <p className="mt-1 text-xs text-muted">
                                  {o.fixesAdverseImpact ? 'Fair to all groups ✓' : `Shortfall ratio gap: ${repair.baseline.ratioGap} → ${o.ratioGap}`} · lowest ratio {o.minImpactRatio ?? '—'} · {o.eligible} eligible ({o.eligibleChange >= 0 ? '+' : ''}{o.eligibleChange})
                                  {o.touchesSkills && <span className="text-amber-700"> · relaxes skill level</span>}
                                </p>
                              </div>
                              <Button kind="pill" size="sm" onClick={() => applyRepair(o)}>Use this</Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="grid gap-3 lg:grid-cols-2">
                {Object.entries(preview.fairness).map(([dim, rep]: any) => (
                  <div key={dim} className="rounded-2xl border border-line bg-white p-3.5 text-sm">
                    <p className="mb-1.5 flex items-center justify-between font-semibold capitalize">
                      <span>{dim.replace('_', ' ')}</span>
                      {rep.adverseImpactDetected && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-[#14162E]">Below 80%</span>}
                    </p>
                    <ul className="divide-y divide-line/60 text-xs">
                      {Object.values(rep.groups).map((g: any) => (
                        <li key={g.groupName} className="flex justify-between gap-2 py-1.5">
                          <span className="font-medium">{g.groupName}</span>
                          <span className="tabular-nums text-muted">{g.isSuppressed ? 'too few to show' : `${Math.round(g.selectionRate * 100)}% · ratio ${g.impactRatio ?? '—'}`}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
                <div className="min-w-[240px] flex-1">
                  <Field label="Reason for saving new rule version"><input className={`${inputCls} w-full`} value={rationale} onChange={e => setRationale(e.target.value)} placeholder="e.g. Adjusted 10th cutoff per fairness check" /></Field>
                </div>
                <Button busy={act.busy} disabled={rationale.length < 5} onClick={publish}>Save as new rule version</Button>
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card title="Immutable rule history">
        <Table head={['Version', 'Published', 'Rationale']}>
          {data.versions.map((v: any) => (
            <tr key={v.id}>
              <Td><span className="font-semibold">v{v.version_no}</span>{v.id === data.drive.currentVersionId && <span className="ml-2 rounded-full bg-ink px-2 py-0.5 text-[11px] text-white">Current</span>}</Td>
              <Td className="text-xs text-muted">{fmtDateTime(v.publishedAt)}</Td>
              <Td>{v.rationale}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </>
  );
}

function Appeals() {
  const { data, reload } = useApi('/api/v2/tpo/appeals');
  const act = useAction();
  const [note, setNote] = useState<Record<string, string>>({});
  const [tab, setTab] = useState<'pending' | 'all'>('pending');
  if (!data) return null;
  const list = data as any[];
  const pending = list.filter(a => a.status === 'pending');
  const visible = tab === 'pending' ? pending : list;

  return (
    <Card
      title={`Student appeals (${pending.length} pending)`}
      actions={
        <FilterTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'pending', label: 'Pending', count: pending.length },
            { value: 'all', label: 'All', count: list.length },
          ]}
        />
      }
    >
      <ErrorBox error={act.error} />
      {visible.length === 0 ? <Empty>No appeals in this queue.</Empty> : (
        <ul className="flex flex-col gap-3">
          {visible.map((a: any) => (
            <li key={a.id} className="rounded-2xl border border-line bg-paper p-4 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{a.student} <span className="font-normal text-muted">({a.enrollmentNo}) · {a.drive}</span></p>
                <span className="text-xs text-muted">Submitted {fmtDate(a.createdAt)} · SLA {fmtDate(a.dueAt)}</span>
              </div>
              <p className="mt-2 rounded-xl border border-line/70 bg-white px-3 py-2 italic">&ldquo;{a.reason}&rdquo;</p>
              <ul className="mt-2">{a.failing.map((f: string, i: number) => <CheckLine key={i} passed={false}>{f}</CheckLine>)}</ul>
              {a.status === 'pending' ? (
                <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                  <div className="min-w-[220px] flex-1">
                    <Field label="Response to student"><input className={`${inputCls} w-full`} value={note[a.id] ?? ''} onChange={e => setNote({ ...note, [a.id]: e.target.value })} placeholder="Decision explanation (min 5 chars)…" /></Field>
                  </div>
                  <Button size="sm" busy={act.busy} disabled={(note[a.id] ?? '').length < 5} onClick={async () => { if (await act.run(() => api(`/api/v2/tpo/appeals/${a.id}/decide`, { body: { status: 'overturned', note: note[a.id] } }))) { pushToast('Appeal approved — student marked eligible.'); reload(); } }}>Override (make eligible)</Button>
                  <Button kind="secondary" size="sm" busy={act.busy} disabled={(note[a.id] ?? '').length < 5} onClick={async () => { if (await act.run(() => api(`/api/v2/tpo/appeals/${a.id}/decide`, { body: { status: 'upheld', note: note[a.id] } }))) { pushToast('Decision upheld.'); reload(); } }}>Keep decision</Button>
                </div>
              ) : (
                <p className="mt-2 text-xs"><span className="rounded-full bg-ink px-2 py-0.5 font-semibold capitalize text-white">{a.status}</span> <span className="ml-2 text-muted">{a.note}</span></p>
              )}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
