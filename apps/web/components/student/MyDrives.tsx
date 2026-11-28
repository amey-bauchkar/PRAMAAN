'use client';

import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { ArrowRight, Sparkles } from 'lucide-react';
import { api, fmtDate, fmtDateTime, lpa, useAction, useApi } from '@/lib/api';
import { Button, Card, CheckLine, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, ResultBadge } from '../ui';
import { DecisionTrace } from './DecisionTrace';
import { Lang, LANGS, loadLang, reasonText, saveLang, timingText, ui } from '@/lib/i18n';

const HORIZON = {
  in_time: 'bg-ink/10 text-ink',
  tight: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  next_drives: 'bg-line text-muted',
} as const;

type DriveTab = 'all' | 'eligible' | 'applied' | 'ineligible';

export function MyDrives() {
  const { data, error, reload } = useApi('/api/v2/student/drives');
  const act = useAction();
  const [appealFor, setAppealFor] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>('en');
  const [tab, setTab] = useState<DriveTab>('all');

  useEffect(() => setLang(loadLang()), []);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const pp = data.proofPath;
  const drives = data.drives as any[];

  const eligibleDrives = drives.filter(d => d.decision?.result === 'eligible');
  const appliedDrives = drives.filter(d => !!d.application);
  const ineligibleDrives = drives.filter(d => d.decision && d.decision.result !== 'eligible');

  const visible = drives.filter(d => {
    if (tab === 'eligible') return d.decision?.result === 'eligible';
    if (tab === 'applied') return !!d.application;
    if (tab === 'ineligible') return d.decision && d.decision.result !== 'eligible';
    return true;
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="ST-07"
        title={ui(lang, 'drives.title')}
        actions={
          <div className="flex items-center gap-1 rounded-2xl border border-line bg-card p-1 text-xs" role="group" aria-label={ui(lang, 'lang')}>
            {LANGS.map(l => (
              <button key={l.code} type="button" lang={l.code} aria-pressed={lang === l.code} onClick={() => { setLang(l.code); saveLang(l.code); }}
                className={`rounded-xl px-2.5 py-1 font-semibold transition ${lang === l.code ? 'bg-ink text-white' : 'text-muted hover:text-ink'}`}>{l.label}</button>
            ))}
          </div>
        }
      >
        <p>{ui(lang, 'drives.intro')}</p>
        {ui(lang, 'draftNote') && <p className="mt-1 text-xs text-muted">{ui(lang, 'draftNote')}</p>}
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <Card
        title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand" /> {ui(lang, 'path.title', { n: pp.eligibleNow, total: pp.total })}</span>}
        subtitle="Deterministic what-if check against published rules (2 h/day study estimate; +2 days for mentor booking at L3)."
      >
        {pp.actions.length === 0 ? <p className="text-sm text-muted">No single skill would make you eligible for another drive right now.</p> : (
          <ol className="grid gap-3 md:grid-cols-2">
            {pp.actions.map((a: any, i: number) => (
              <li key={a.skillId} className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 ${i === 0 ? 'border-2 border-accent bg-accent/15' : 'border-line bg-paper'}`}>
                <div>
                  <span className="font-semibold" lang={lang}>{ui(lang, 'path.action', { skill: a.name, proof: String(a.targetProof).replace(/^L/, 'Level '), lvl: a.targetLevel > 1 ? ui(lang, 'path.lvl', { level: a.targetLevel }) : '', n: a.unlocksCount, drives: a.drives.join(', ') })}</span>
                  {a.timing && (
                    <>
                      <p className="mt-1.5 text-xs text-muted" lang={lang}>{timingText(a.timing, lang)}</p>
                      <ul className="mt-2 flex flex-wrap gap-1.5">
                        {a.timing.drives.map((t: any) => (
                          <li key={t.driveId} className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${HORIZON[t.horizon as keyof typeof HORIZON]}`}>
                            {t.title}: {ui(lang, `h.${t.horizon}`)} · {ui(lang, 'daysLeft', { n: t.daysLeft })}
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </div>
                <Link href="/student/proofs" className="inline-flex items-center gap-1 self-start text-xs font-semibold text-brand hover:underline">
                  Prove {a.name} <ArrowRight className="h-3 w-3" />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <FilterTabs
          value={tab}
          onChange={setTab}
          options={[
            { value: 'all', label: 'All drives', count: drives.length },
            { value: 'eligible', label: 'Eligible', count: eligibleDrives.length },
            { value: 'ineligible', label: 'Needs attention', count: ineligibleDrives.length },
            { value: 'applied', label: 'Applied', count: appliedDrives.length },
          ]}
        />
      </div>

      {visible.length === 0 ? (
        <Empty>No drives match this filter.</Empty>
      ) : (
        <div className="flex flex-col gap-4">
          {visible.map((d: any) => {
            const checks = (d.decision?.checks ?? []) as any[];
            const failed = checks.filter(c => c.passed !== true);
            const passed = checks.filter(c => c.passed === true);
            return (
              <Card
                key={d.id}
                title={<span>{d.title}</span>}
                subtitle={<span>{d.company} · {fmtDate(d.startsAt)} · <span className="font-semibold text-ink">{lpa(d.ctc)}</span> · rules v{d.ruleVersion}</span>}
                actions={
                  <div className="flex flex-wrap items-center gap-2">
                    {d.application && <span className="rounded-full bg-brand/15 px-3 py-1 text-xs font-semibold capitalize text-brand">{d.application.replace(/_/g, ' ')}</span>}
                    {d.decision ? <ResultBadge result={d.decision.result} /> : <span className="text-xs font-semibold text-muted">{ui(lang, 'notPublished')}</span>}
                  </div>
                }
              >
                {d.rounds.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-1.5">
                    {d.rounds.map((r: any) => (
                      <span key={r.title + r.startsAt} className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs text-muted">
                        <span className="font-semibold text-ink">{r.title}</span> · {fmtDateTime(r.startsAt)}
                      </span>
                    ))}
                  </div>
                )}

                {d.decision && (
                  <div className="flex flex-col gap-3">
                    {d.decision.overridden && <Notice tone="success">The placement office updated this decision after your appeal.</Notice>}

                    {failed.length > 0 && (
                      <ul className="divide-y divide-line/60 rounded-2xl border border-red-600/20 bg-red-600/[0.03] px-3.5">
                        {failed.map((c: any) => <CheckLine key={c.id} passed={c.passed}><span lang={lang}>{reasonText(c, lang)}</span></CheckLine>)}
                      </ul>
                    )}

                    {passed.length > 0 && (
                      failed.length === 0 ? (
                        <ul className="divide-y divide-line/60 rounded-2xl border border-line bg-paper px-3.5">
                          {passed.map((c: any) => <CheckLine key={c.id} passed={c.passed}><span lang={lang}>{reasonText(c, lang)}</span></CheckLine>)}
                        </ul>
                      ) : (
                        <details className="rounded-2xl border border-line bg-paper px-3.5 py-2 text-sm">
                          <summary className="cursor-pointer text-xs font-semibold text-muted hover:text-ink">Show {passed.length} passed rule checks</summary>
                          <ul className="mt-1 divide-y divide-line/60">
                            {passed.map((c: any) => <CheckLine key={c.id} passed={c.passed}><span lang={lang}>{reasonText(c, lang)}</span></CheckLine>)}
                          </ul>
                        </details>
                      )
                    )}

                    <DecisionTrace decisionId={d.decision.id} />

                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                      <div className="flex flex-wrap items-center gap-3">
                        {d.decision.result === 'eligible' && !d.application && (
                          <Button busy={act.busy} onClick={async () => {
                            if (await act.run(() => api(`/api/v2/student/drives/${d.id}/apply`, { method: 'POST' }))) {
                              const m = `Applied to ${d.title}.`;
                              setMsg(m); pushToast(m); reload();
                            }
                          }}>{ui(lang, 'apply')}</Button>
                        )}
                        {d.application === 'offered' && <OfferButtons drive={d} onDone={reload} />}
                        {d.decision.result !== 'eligible' && !d.decision.appeal && (
                          appealFor !== d.id && <Button kind="secondary" size="sm" onClick={() => setAppealFor(d.id)}>{ui(lang, 'appeal')}</Button>
                        )}
                        {d.decision.appeal && <span className="rounded-full border border-line bg-paper px-3 py-1 text-xs">Appeal: <span className="font-semibold capitalize">{d.decision.appeal.status}</span>{d.decision.appeal.note ? ` — ${d.decision.appeal.note}` : ''}</span>}
                      </div>
                      <span className="text-xs text-muted">Checked {fmtDateTime(d.decision.decidedAt)}</span>
                    </div>

                    {appealFor === d.id && (
                      <div className="flex flex-col gap-2 rounded-2xl border border-line bg-paper p-3.5">
                        <Field label="Why do you think this result is wrong?"><textarea className={inputCls} rows={3} value={reason} onChange={e => setReason(e.target.value)} /></Field>
                        <div className="flex gap-2">
                          <Button size="sm" busy={act.busy} disabled={reason.length < 10} onClick={async () => {
                            const r = await act.run(() => api('/api/v2/student/appeals', { body: { decisionId: d.decision.id, reason } }));
                            if (r) { setMsg(r.message); pushToast(r.message); setAppealFor(null); setReason(''); reload(); }
                          }}>Send appeal</Button>
                          <Button kind="secondary" size="sm" onClick={() => setAppealFor(null)}>Cancel</Button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function OfferButtons({ drive, onDone }: { drive: any; onDone: () => void }) {
  const act = useAction();
  const respond = async (accept: boolean) => {
    if (await act.run(() => api(`/api/v2/student/offers/${drive.applicationId}/respond`, { body: { accept } }))) {
      pushToast(accept ? 'Offer accepted!' : 'Offer declined.', accept ? 'success' : 'warn');
      onDone();
    }
  };
  return <span className="flex gap-2"><Button size="sm" busy={act.busy} onClick={() => respond(true)}>Accept offer</Button><Button kind="secondary" size="sm" busy={act.busy} onClick={() => respond(false)}>Decline</Button></span>;
}
