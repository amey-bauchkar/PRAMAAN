'use client';

import React, { useState } from 'react';
import { Bot } from 'lucide-react';
import { api, fmtDateTime, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';

const KIND: Record<string, string> = {
  slot_allocation: 'Schedule',
  gap_alert: 'Skill-gap alert',
  support_candidate: 'Mentoring',
  interview_questions: 'Interview questions',
  shortlist: 'Recruiter shortlist',
};

type PropTab = 'pending' | 'decided' | 'activity';

export function Proposals() {
  const { data, error, reload } = useApi('/api/v2/tpo/proposals');
  const act = useAction();
  const [note, setNote] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<PropTab>('pending');

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const pending = data.proposals.filter((p: any) => p.status === 'pending');
  const decided = data.proposals.filter((p: any) => p.status !== 'pending').slice(0, 30);

  const decide = async (id: string, decision: 'approve' | 'reject') => {
    const r = await act.run(() => api(`/api/v2/tpo/proposals/${id}/decide`, { body: { decision, note: note[id] } }));
    if (r) { setMsg(r.effect); pushToast(r.effect, decision === 'approve' ? 'success' : 'warn'); reload(); }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="AD-09 · Human-in-the-loop governance" title={`Proposals (${pending.length} waiting)`}>
        Automated helpers read data and prepare drafts; nothing that changes a student&apos;s candidacy executes until you approve it here.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <FilterTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: 'Waiting for decision', count: pending.length },
          { value: 'decided', label: 'Decided history', count: decided.length },
          { value: 'activity', label: 'Helper log', count: data.recentActions.length },
        ]}
      />

      {tab === 'pending' && (
        pending.length === 0 ? (
          <Empty>Nothing is waiting for your approval right now. Scan JDs, check placement readiness, or parse an inbound email to generate proposals.</Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {pending.map((p: any) => (
              <Card
                key={p.id}
                title={p.title}
                subtitle={
                  <span className="inline-flex flex-wrap items-center gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 rounded-full border border-line bg-paper px-2 py-0.5"><Bot className="h-3 w-3 text-brand" /> {p.agent_name}</span>
                    <span className="font-mono text-muted">{p.model_version}</span>
                    <span>· {fmtDateTime(p.createdAt)}</span>
                  </span>
                }
                actions={<span className="rounded-full border border-brand/30 bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">{KIND[p.kind] ?? p.kind}</span>}
              >
                <p className="text-sm leading-relaxed">{p.rationale}</p>
                {p.kind === 'slot_allocation' && (
                  <div className="mt-3">
                    <Table head={['Round', 'Time', 'Room']}>
                      {p.payload.allocations.map((a: any, i: number) => <tr key={i}><Td>{a.label}</Td><Td>{fmtDateTime(a.start)}</Td><Td>{a.roomName ?? a.note}</Td></tr>)}
                    </Table>
                  </div>
                )}
                {p.kind === 'support_candidate' && (
                  <p className="mt-2 rounded-xl border border-line bg-paper px-3 py-2 text-sm">Suggested mentor: <span className="font-semibold">{p.payload.mentorName ?? 'none available'}</span></p>
                )}
                <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-3">
                  <div className="min-w-[220px] flex-1">
                    <Field label="Note (optional)"><input className={`${inputCls} w-full`} value={note[p.id] ?? ''} onChange={e => setNote({ ...note, [p.id]: e.target.value })} placeholder="Decision rationale..." /></Field>
                  </div>
                  <Button busy={act.busy} onClick={() => decide(p.id, 'approve')}>Approve</Button>
                  <Button kind="secondary" busy={act.busy} onClick={() => decide(p.id, 'reject')}>Reject</Button>
                </div>
              </Card>
            ))}
          </div>
        )
      )}

      {tab === 'decided' && (
        <Card title="Decided proposals">
          <Table head={['Suggestion', 'Type', 'Decision', 'When']}>
            {decided.map((p: any) => (
              <tr key={p.id}>
                <Td className="font-semibold">{p.title}</Td>
                <Td>{KIND[p.kind] ?? p.kind}</Td>
                <Td>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p.status === 'applied' ? 'bg-ink text-white' : 'border border-line text-muted'}`}>
                    {p.status === 'applied' ? 'Approved' : 'Rejected'}
                  </span>
                  {p.decision_note && <span className="ml-2 text-xs text-muted">{p.decision_note}</span>}
                </Td>
                <Td className="text-xs text-muted">{fmtDateTime(p.decidedAt)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}

      {tab === 'activity' && (
        <Card title="Recent helper activity log">
          <Table head={['When', 'Helper', 'Action', 'Input', 'Result']}>
            {data.recentActions.map((a: any, i: number) => (
              <tr key={i}><Td className="text-xs text-muted">{fmtDateTime(a.createdAt)}</Td><Td>{a.agent_name}</Td><Td className="font-mono text-xs">{a.tool}</Td><Td className="font-mono text-xs">{JSON.stringify(a.input_summary)}</Td><Td className="font-mono text-xs">{JSON.stringify(a.output_summary)}</Td></tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
