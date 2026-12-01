'use client';

import React, { useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { Button, Card, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';

const NAMES: Record<string, string> = {
  placement_operations: 'Run placements for my college',
  repo_verification: 'Read my selected repositories',
  recruiter_sharing: 'Share verified skills with approved recruiters',
  analytics_research: 'Anonymous batch statistics',
  model_evaluation: 'Improve question quality (anonymous)',
  fairness_monitoring: 'Use gender and category only for fairness checks',
};

export function Privacy() {
  const { data, error, reload } = useApi('/api/v2/student/privacy');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [reqNote, setReqNote] = useState('');
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const toggle = async (code: string, active: boolean) => {
    if (active && code === 'repo_verification' && !window.confirm('Stop sharing your repositories? Code that proved a skill will be removed, and skills that depended only on it go back to Claimed.')) return;
    setBusyKey(`consent:${code}`);
    try {
      const r = await act.run(() => api('/api/v2/student/consents', { body: { purpose: code, action: active ? 'revoke' : 'grant' } }));
      if (r) {
        const m = r.message ?? (r.active ? 'Consent granted.' : 'Consent withdrawn.');
        setMsg(m); pushToast(m, r.active ? 'success' : 'warn'); reload();
      }
    } finally { setBusyKey(null); }
  };
  const request = async (type: string) => {
    setBusyKey(type);
    try {
      const r = await act.run(() => api('/api/v2/student/data-requests', { body: { type, ...(reqNote.trim() ? { note: reqNote.trim() } : {}) } }));
      if (r) { setMsg(r.message); pushToast(r.message); setReqNote(''); reload(); }
    } finally { setBusyKey(null); }
  };
  const exportData = async () => {
    setBusyKey('export');
    try {
      const d = await act.run(() => api('/api/v2/student/export'));
      if (!d) return;
      const url = URL.createObjectURL(new Blob([JSON.stringify(d, null, 2)], { type: 'application/json' }));
      const a = document.createElement('a'); a.href = url; a.download = 'my-pramaan-data.json'; a.click(); URL.revokeObjectURL(url);
      pushToast('Downloaded your complete PRAMAAN data JSON.');
    } finally { setBusyKey(null); }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="ST-08 · India DPDP Act 2023" title="Privacy & Consent">
        You own your evidence trail and consent choices. Withdrawing consent updates downstream recruiter visibility and skill verification immediately.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      {data.isMinor && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-accent bg-accent/15 p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
            <div>
              <p className="font-semibold text-[#14162E]">Under-18 Privacy Protections Active</p>
              <p className="mt-0.5 text-sm text-[#14162E]/85">Camera proctoring, typing summaries, and behavioral monitoring are disabled for you. Recruiter sharing requires verified parent/guardian approval.</p>
            </div>
          </div>
          <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold capitalize text-[#14162E] shadow-sm">
            Guardian consent: {data.guardianConsent ?? 'Pending'}
          </span>
        </div>
      )}

      <Card title="Consent permissions" subtitle="Granular per-purpose control with automatic retention limits.">
        <ul className="divide-y divide-line">
          {data.purposes.map((p: any) => (
            <li key={p.code} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold">{NAMES[p.code] ?? p.code}</p>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.active ? 'bg-ink text-white' : 'border border-line bg-paper text-muted'}`}>
                    {p.active ? 'Active' : 'Off'}
                  </span>
                  <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[11px] text-muted">
                    Retained up to {Math.round(p.retentionDays / 365 * 10) / 10} yrs
                  </span>
                </div>
                <p className="mt-1 text-sm text-muted">{p.description}</p>
                {p.active && p.grantedAt && <p className="mt-0.5 text-xs text-muted">Granted on {fmtDate(p.grantedAt)}</p>}
              </div>
              <Button
                kind={p.active ? 'danger' : 'secondary'}
                size="sm"
                busy={busyKey === `consent:${p.code}`}
                disabled={busyKey !== null || (!p.active && p.blockedForMinor)}
                onClick={() => toggle(p.code, p.active)}
                aria-label={`${p.active ? 'Withdraw' : 'Give'} consent: ${NAMES[p.code] ?? p.code}`}
              >
                {p.active ? 'Withdraw consent' : p.blockedForMinor ? 'Needs guardian approval' : 'Give consent'}
              </Button>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Your Data Principal rights" subtitle="Export, correct, erase, or file a grievance (30-day statutory SLA).">
          <div className="flex flex-col gap-3">
            <Field label="Optional details for correction or grievance">
              <input className={inputCls} value={reqNote} onChange={e => setReqNote(e.target.value)} placeholder="e.g. Correct my 12th marks percentage to 88.4%" />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button kind="secondary" size="sm" busy={busyKey === 'export'} disabled={busyKey !== null} onClick={exportData}>Download my data (JSON)</Button>
              <Button kind="secondary" size="sm" busy={busyKey === 'correction'} disabled={busyKey !== null} onClick={() => request('correction')}>Request correction</Button>
              <Button kind="secondary" size="sm" busy={busyKey === 'grievance'} disabled={busyKey !== null} onClick={() => request('grievance')}>File grievance</Button>
              <Button kind="danger" size="sm" busy={busyKey === 'erasure'} disabled={busyKey !== null} onClick={() => window.confirm('Ask for your data to be deleted? The placement office must reply within 30 days.') && request('erasure')}>Delete my data</Button>
            </div>
          </div>
          {data.dataRequests.length > 0 && (
            <div className="mt-4">
              <Table head={['Request', 'Status', 'Due by']}>
                {data.dataRequests.map((r: any) => (
                  <tr key={r.id}>
                    <Td className="font-semibold capitalize">{r.type}</Td>
                    <Td><span className="rounded-full border border-line bg-paper px-2 py-0.5 text-xs font-semibold capitalize">{r.status}</span></Td>
                    <Td className="text-xs text-muted">{fmtDate(r.dueAt)}</Td>
                  </tr>
                ))}
              </Table>
            </div>
          )}
        </Card>
        <Card title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /> How your scores work</span>} subtitle="Plain-language transparency (no hidden black-box scoring).">
          <ul className="space-y-2 text-sm text-muted">
            {data.howScoresWork.map((s: string, i: number) => (
              <li key={i} className="rounded-xl border border-line/70 bg-paper px-3.5 py-2.5 text-ink">{s}</li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
