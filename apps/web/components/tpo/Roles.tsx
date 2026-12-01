'use client';

import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { api, fmtDateTime, useAction, useApi } from '@/lib/api';
import { useMe } from '../WorkspaceShell';
import { DataRequests } from './DataRequests';
import { RecruiterAccess } from './AccessAndOutcomes';
import { Invitations } from './Invitations';
import { Button, Card, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';

type RolesTab = 'team' | 'invites' | 'access' | 'audit';

export function Roles() {
  const me = useMe();
  const { data, error, reload } = useApi('/api/v2/tpo/members');
  const auditLog = useApi('/api/v2/tpo/audit');
  const act = useAction();
  const [form, setForm] = useState({ email: '', role: 'mentor', departmentId: '' });
  const [msg, setMsg] = useState<{ text: string; tone?: 'success' | 'warn' } | null>(null);
  const [tab, setTab] = useState<RolesTab>('team');

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const canManage = me && ['officer', 'college_admin', 'platform_admin'].includes(me.role);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="AD-12 · Multi-tenant isolation" title="Team & Activity Log">
        Your college&apos;s data is isolated by row-level security. Only college officers manage access here; the university sees aggregates only.
      </PageHeader>
      {msg && <Notice tone={msg.tone ?? 'success'}>{msg.text}</Notice>}
      <ErrorBox error={act.error} />

      <FilterTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'team', label: 'Staff & Roles', count: data.members.length },
          ...(canManage ? [{ value: 'invites' as RolesTab, label: 'Invitations & CSV' }] : []),
          { value: 'access', label: 'Recruiters & DPDP Requests' },
          { value: 'audit', label: 'Audit Log', count: auditLog.data?.length },
        ]}
      />

      {tab === 'team' && (
        <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
          <Card title="Staff and recruiters">
            <Table head={['Name', 'Role', 'Dept', 'Status', '']}>
              {data.members.map((m: any) => (
                <tr key={m.id}>
                  <Td><span className="font-semibold">{m.full_name}</span><span className="block text-xs text-muted">{m.email}</span></Td>
                  <Td className="capitalize">{m.role.replace('_', ' ')}</Td>
                  <Td>{m.department ?? '—'}</Td>
                  <Td><span className={`rounded-full px-2 py-0.5 text-xs font-semibold capitalize ${m.status === 'active' ? 'bg-ink text-white' : 'border border-line text-muted'}`}>{m.status}</span></Td>
                  <Td>
                    {canManage && m.status === 'active' && m.role !== 'officer' && (
                      <Button kind="ghost" size="sm" busy={act.busy} onClick={async () => { if (await act.run(() => api(`/api/v2/tpo/members/${m.id}/status`, { body: { status: 'suspended' } }))) { pushToast('Access suspended.', 'warn'); reload(); } }}>Suspend</Button>
                    )}
                    {canManage && m.status === 'suspended' && (
                      <Button kind="ghost" size="sm" busy={act.busy} onClick={async () => { if (await act.run(() => api(`/api/v2/tpo/members/${m.id}/status`, { body: { status: 'active' } }))) { pushToast('Access reactivated.'); reload(); } }}>Reactivate</Button>
                    )}
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>

          <div className="flex flex-col gap-4">
            <Card title="Accounts by role">
              <ul className="divide-y divide-line/60 text-sm">
                {data.counts.map((c: any) => (
                  <li key={c.role} className="flex items-center justify-between py-2">
                    <span className="capitalize text-muted">{c.role.replace('_', ' ')}</span>
                    <span className="font-display text-lg font-medium tabular-nums">{c.n}</span>
                  </li>
                ))}
              </ul>
            </Card>
            {canManage && (
              <Card title="Add an existing user">
                <div className="flex flex-col gap-3">
                  <Field label="Email"><input className={inputCls} value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="name@college.edu" /></Field>
                  <Field label="Role"><select className={inputCls} value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>{['mentor', 'dept_coordinator', 'officer', 'recruiter'].map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}</select></Field>
                  <Field label="Department"><select className={inputCls} value={form.departmentId} onChange={e => setForm({ ...form, departmentId: e.target.value })}><option value="">None</option>{data.departments.map((d: any) => <option key={d.id} value={d.id}>{d.code}</option>)}</select></Field>
                  <Button busy={act.busy} onClick={async () => {
                    if (await act.run(() => api('/api/v2/tpo/members', { body: { ...form, departmentId: form.departmentId || null } }))) {
                      setMsg({ text: 'Member added.', tone: 'success' }); pushToast('Member added to workspace.'); reload();
                    }
                  }}>Add member</Button>
                </div>
              </Card>
            )}
          </div>
        </div>
      )}

      {tab === 'invites' && canManage && <Invitations />}

      {tab === 'access' && (
        <div className="flex flex-col gap-5">
          <RecruiterAccess />
          <DataRequests />
        </div>
      )}

      {tab === 'audit' && (
        <Card
          title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /> Tamper-evident activity log</span>}
          subtitle="Append-only hash chain covering every eligibility rule, agent decision, consent, and access change."
          actions={
            <Button kind="secondary" size="sm" busy={act.busy} onClick={async () => {
              const r = await act.run(() => api('/api/v2/tpo/audit/verify'));
              if (r) {
                const tone = r.valid ? 'success' : 'warn';
                setMsg({ text: r.message, tone }); pushToast(r.message, tone);
              }
            }}>Verify hash chain</Button>
          }
        >
          {!auditLog.data ? <Loading /> : (
            <Table head={['#', 'When', 'Action', 'Target', 'Actor', 'Hash']}>
              {auditLog.data.map((a: any) => (
                <tr key={a.seq}>
                  <Td className="tabular-nums">{a.seq}</Td>
                  <Td className="text-xs text-muted">{fmtDateTime(a.occurredAt)}</Td>
                  <Td className="font-mono text-xs font-semibold">{a.action}</Td>
                  <Td>{a.object_type}</Td>
                  <Td className="capitalize">{a.actor_type}</Td>
                  <Td className="font-mono text-xs text-muted">{a.hash}…</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      )}
    </div>
  );
}
