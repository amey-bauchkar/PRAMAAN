'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { AlertTriangle, Sparkles } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { PairedBars } from '../charts';
import { Button, Card, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast } from '../ui';

export function Demand() {
  const { data, error, reload } = useApi('/api/v2/tpo/demand');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [jd, setJd] = useState({ title: '', body: '' });
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const scan = async () => {
    const r = await act.run(() => api('/api/v2/tpo/demand/scan', { method: 'POST' }));
    if (r) {
      const m = `Scanned ${r.scanned} JDs and created ${r.proposals} proposal alert(s).`;
      setMsg(m); pushToast(m); reload();
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="AD-02 · Market demand"
        title="Industry Skill Gaps"
        actions={<Button busy={act.busy} onClick={scan}><Sparkles className="h-4 w-4" /> Scan job descriptions</Button>}
      >
        Comparing {data.sampleSize} company job descriptions ({fmtDate(data.dateFrom)} – {fmtDate(data.dateTo)}) against Verified skills of {data.cohortSize} students.
      </PageHeader>
      {msg && <Notice tone="success">{msg} <Link className="font-semibold text-brand underline" href="/tpo/proposals">Open Proposals →</Link></Notice>}
      <ErrorBox error={act.error} />

      {data.alerts.length > 0 && (
        <div className="grid gap-3 md:grid-cols-2">
          {data.alerts.map((a: any) => (
            <div key={a.skillId} className="flex items-start gap-3 rounded-2xl border-2 border-accent bg-accent/15 p-4 text-sm">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
              <div>
                <p className="font-semibold text-[#14162E]">{a.name} · High gap alert</p>
                <p className="mt-0.5 text-xs text-[#14162E]/85">{a.message}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      <Card title="Employer demand vs verified batch supply" subtitle="Matched deterministically against canonical taxonomy names and known aliases.">
        <PairedBars
          a="Share of JDs asking for skill"
          b="Share of students with Verified proof"
          rows={data.rows.slice(0, 15).map((r: any) => ({
            label: r.name,
            a: r.demandPercent,
            b: r.supplyPercent,
            detail: `${r.name}: ${r.demandCount}/${data.sampleSize} JDs (${r.demandPercent}%); Verified for ${r.supplyCount}/${data.cohortSize} students (${r.supplyPercent}%)`,
          }))}
        />
      </Card>

      <Card title="Ingest a new job description" subtitle="Add a JD to update the live employer demand curve.">
        <div className="grid gap-3">
          <Field label="Role / JD Title"><input className={inputCls} value={jd.title} onChange={e => setJd({ ...jd, title: e.target.value })} placeholder="e.g. Cloud & DevOps Engineer" /></Field>
          <Field label="Job description text"><textarea className={inputCls} rows={4} value={jd.body} onChange={e => setJd({ ...jd, body: e.target.value })} placeholder="Paste required skills, responsibilities, tech stack..." /></Field>
          <div>
            <Button busy={act.busy} disabled={jd.title.trim().length < 3 || jd.body.trim().length < 20} onClick={async () => {
              if (await act.run(() => api('/api/v2/tpo/demand/jds', { body: jd }))) {
                setJd({ title: '', body: '' }); pushToast('JD ingested into corpus.'); reload();
              }
            }}>Add JD</Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
