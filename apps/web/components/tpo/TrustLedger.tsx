'use client';

import React, { useEffect, useState } from 'react';
import { Copy, ShieldAlert, ShieldCheck } from 'lucide-react';
import { API_URL, DEMO_MODE } from '@/lib/session';
import { api, fmtDateTime, lpa, useAction, useApi } from '@/lib/api';
import { Button, Card, ErrorBox, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';

const KIND: Record<string, string> = { offer_accepted: 'Placement', rule_published: 'Rules published', decisions_published: 'Decisions published' };

/** The college's own view of its placement ledger, with the checks an auditor would run. */
export function TrustLedger() {
  const led = useApi('/api/v2/tpo/ledger');
  const act = useAction();
  const [report, setReport] = useState<any>(null);
  const [sample, setSample] = useState<any>(null);
  const [tampered, setTampered] = useState<any>(null);
  const [demoOrg, setDemoOrg] = useState<string | null>(null);

  useEffect(() => {
    if (!DEMO_MODE) return;
    fetch(`${API_URL}/api/demo/ledger`, { cache: 'no-store' }).then(r => r.json()).then(j => setDemoOrg(j.orgId ?? null)).catch(() => setDemoOrg(null));
  }, []);
  if (led.error) return <ErrorBox error={led.error} />;
  if (!led.data) return <Loading />;
  const d = led.data;
  const total = d.verifiedPlacements + d.collegeRecordedPlacements;
  const publicUrl = typeof window === 'undefined' ? '' : `${window.location.origin}/ledger/${d.orgId}`;

  const verify = async () => {
    const r = await act.run(() => api('/api/v2/tpo/ledger/verify', { method: 'POST' }));
    if (r) { setReport(r); pushToast(r.valid ? 'Ledger integrity verified ✓' : 'Ledger tampering detected!', r.valid ? 'success' : 'error'); }
  };
  const audit = async () => {
    const r = await act.run(() => api('/api/v2/tpo/ledger/audit', { body: { k: 5 } }));
    if (r) { setSample(r); pushToast('Audited 5 random placements.'); }
  };
  const demo = async (what: 'tamper' | 'rewrite' | 'restore') => {
    const res = await act.run(async () => (await fetch(`${API_URL}/api/demo/ledger/${what}`, { method: 'POST' })).json());
    if (res) { setTampered(what === 'restore' ? null : { ...res, what }); setSample(null); await verify(); led.reload(); }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Trust & Auditability" title="Trust Ledger">
        Every verified placement carries both a recruiter signature and a student signature, chained into a public Merkle log anyone can audit.
      </PageHeader>
      <ErrorBox error={act.error} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat tone="brand" label="Verified placements" value={d.verifiedPlacements} sub="Signed by recruiter + student" />
        <Stat label="College-recorded only" value={d.collegeRecordedPlacements} sub="No signatures (labelled clearly)" />
        <Stat label="Log entries" value={d.head?.size ?? 0} sub={d.head ? `Signed ${fmtDateTime(d.head.signedAt)}` : 'No entries yet'} />
      </div>

      {total > 0 && <Notice>{d.verifiedPlacements} of {total} placements are cryptographically verifiable by anyone. The other {d.collegeRecordedPlacements} are self-reported by the college.</Notice>}

      <Card title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /> Public verification &amp; random audit</span>}>
        <p className="text-sm text-muted">Share this public URL with recruiters, students, and university auditors:</p>
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-paper p-2.5">
          <span className="min-w-0 flex-1 break-all font-mono text-xs">{publicUrl}</span>
          <Button kind="secondary" size="sm" onClick={() => navigator.clipboard.writeText(publicUrl).then(() => pushToast('Public ledger link copied.'))}>
            <Copy className="h-3.5 w-3.5" /> Copy
          </Button>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button busy={act.busy} onClick={verify}>Check entire log</Button>
          <Button kind="secondary" busy={act.busy} disabled={d.verifiedPlacements === 0} onClick={audit}>Audit 5 random placements</Button>
        </div>

        {report && (
          <div className="mt-4">
            <Notice tone={report.valid ? 'success' : 'warn'}>
              {report.valid
                ? `All ${report.entries} entries, ${report.checkpoints} checkpoints, and ${report.offersChecked} placement signatures verified. ${report.witnessed ? `University witnessed ${report.witnessed} state(s) — intact.` : 'No university witness signature yet.'}`
                : `Ledger tampering detected: ${report.problems.length} integrity mismatch(es).`}
            </Notice>
            {!report.valid && (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-700">
                {report.problems.map((p: any, i: number) => <li key={i}>{p.seq ? `Entry ${p.seq}: ` : ''}{p.text}</li>)}
              </ul>
            )}
          </div>
        )}

        {sample && (
          <div className="mt-4 flex flex-col gap-2">
            <p className="text-xs text-muted">Sampled {sample.sample.length} of {sample.population} placements (seed <span className="font-mono">{sample.seed}</span>, root <span className="font-mono">{String(sample.treeRoot).slice(0, 12)}…</span>).</p>
            <Table head={['Entry', 'Company', 'Role', 'CTC', 'Key', 'Domain', 'Recruiter Sig', 'Student Sig']}>
              {sample.sample.map((s: any) => (
                <tr key={s.seq}>
                  <Td className="tabular-nums">{s.seq}</Td>
                  <Td>{s.company}</Td>
                  <Td>{s.role}</Td>
                  <Td className="tabular-nums">{lpa(s.ctcInr)}</Td>
                  <Td><span className="font-mono text-xs">{s.recruiterKeyId}</span></Td>
                  <Td className="text-xs">{s.recruiterDomain ?? 'Unverified'}</Td>
                  <Td className={s.recruiterSignatureValid ? 'font-semibold text-ink' : 'font-semibold text-red-700'}>{s.recruiterSignatureValid ? 'Valid ✓' : 'Mismatch ✕'}</Td>
                  <Td className={s.studentSignatureValid ? 'font-semibold text-ink' : 'font-semibold text-red-700'}>{s.studentSignatureValid ? 'Valid ✓' : 'Mismatch ✕'}</Td>
                </tr>
              ))}
            </Table>
          </div>
        )}
      </Card>

      {DEMO_MODE && demoOrg === d.orgId && (
        <Card className="border-2 border-red-600/30 bg-red-600/[0.03]" title={<span className="flex items-center gap-2 text-red-800"><ShieldAlert className="h-5 w-5" /> Demo simulator: dishonest insider</span>}>
          <p className="text-sm text-muted">
            Demonstrates tamper detection: triple one salary, or rewrite a committed batch of decisions and sign the log again with the log&apos;s signing key. Checking the log then shows the mismatch with the signatures or the university witness.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button kind="danger" size="sm" busy={act.busy} disabled={!!tampered} onClick={() => demo('tamper')}>Tamper 1 salary</Button>
            <Button kind="danger" size="sm" busy={act.busy} disabled={!!tampered} onClick={() => demo('rewrite')}>Rewrite &amp; re-sign log</Button>
            <Button kind="secondary" size="sm" busy={act.busy} disabled={!tampered} onClick={() => demo('restore')}>Restore clean state</Button>
          </div>
          {tampered?.what === 'tamper' && <p className="mt-2 text-xs text-red-700">Entry {tampered.seq}: CTC altered from {lpa(tampered.was)} to {lpa(tampered.now)}.</p>}
          {tampered?.what === 'rewrite' && <p className="mt-2 text-xs text-red-700">Entry {tampered.seq} rewritten and checkpoint re-signed; university witness detects the divergence.</p>}
        </Card>
      )}

      <Card title="Recent ledger entries">
        <Table head={['#', 'Type', 'Summary', 'Leaf Hash', 'When']}>
          {d.entries.map((e: any) => (
            <tr key={e.seq}>
              <Td className="tabular-nums font-semibold">{e.seq}</Td>
              <Td><span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs">{KIND[e.kind] ?? e.kind}</span></Td>
              <Td>{e.summary}</Td>
              <Td className="font-mono text-xs text-muted">{e.leafHash}</Td>
              <Td className="text-xs text-muted">{fmtDateTime(e.at)}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
