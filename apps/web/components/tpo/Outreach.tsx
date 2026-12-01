'use client';

import React, { useState } from 'react';
import { Mail, Send } from 'lucide-react';
import { api, fmtDateTime, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';

const MAIL_STATUS: Record<string, [string, string]> = {
  queued: ['In outbox', 'bg-accent/25 text-[#14162E]'],
  sent: ['Sent ✓', 'bg-ink text-white'],
  replied: ['Replied ✓', 'border border-brand/35 bg-brand/10 text-brand'],
  failed: ['Failed', 'border border-red-600/60 bg-red-600/5 text-red-700'],
};

export function Outreach() {
  const { data, error, reload } = useApi('/api/v2/tpo/outreach');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [replyFor, setReplyFor] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [tmpl, setTmpl] = useState({ name: 'Campus drive invitation 2026–27', subject: 'Invitation for {{company}} campus placements at {{college}}', body: 'Dear {{company}} team,\n\nWe invite your engineering hiring team to participate in upcoming campus placements at {{college}}.\n\nWarm regards,\nTraining & Placement Office' });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const t = data.templates[0];
  const replied = data.messages.filter((m: any) => m.status === 'replied').length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="AD-05" title="Bulk Mailing">
        Send invitation templates across your company directory in one click and track every reply.
      </PageHeader>
      {data.transport === 'outbox' && <Notice tone="warn">SMTP is not configured, so emails stay safely queued in the outbox (set SMTP_HOST to send live).</Notice>}
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Companies in directory" value={data.companies.length} />
        <Stat label="Messages queued / sent" value={data.messages.length} />
        <Stat tone="brand" label="Replies recorded" value={replied} />
      </div>

      {t ? (
        <Card
          title={<span className="flex items-center gap-2"><Mail className="h-5 w-5 text-brand" /> Template: {t.name}</span>}
          actions={
            <Button busy={act.busy} onClick={async () => {
              const r = await act.run(() => api('/api/v2/tpo/outreach/send', { body: { templateId: t.id } }));
              if (r) { const m = `${r.recipients} message(s) created. ${r.note}`; setMsg(m); pushToast(m); reload(); }
            }}><Send className="h-3.5 w-3.5" /> Send to all {data.companies.length} companies</Button>
          }
        >
          <p className="text-sm font-semibold">{t.subject}</p>
          <pre className="mt-2 whitespace-pre-wrap rounded-2xl border border-line bg-paper p-4 font-sans text-sm leading-relaxed">{t.body}</pre>
          <p className="mt-2 text-xs text-muted">{'{{company}}'} and {'{{college}}'} are automatically substituted per recipient.</p>
        </Card>
      ) : (
        <Card title="Create an invitation template" subtitle="Set up your campus drive email template before emailing companies.">
          <div className="flex flex-col gap-3">
            <Field label="Template name"><input className={inputCls} value={tmpl.name} onChange={e => setTmpl({ ...tmpl, name: e.target.value })} /></Field>
            <Field label="Subject"><input className={inputCls} value={tmpl.subject} onChange={e => setTmpl({ ...tmpl, subject: e.target.value })} /></Field>
            <Field label="Body"><textarea className={inputCls} rows={4} value={tmpl.body} onChange={e => setTmpl({ ...tmpl, body: e.target.value })} /></Field>
            <div>
              <Button size="sm" busy={act.busy} disabled={tmpl.name.trim().length < 2 || tmpl.subject.trim().length < 3 || tmpl.body.trim().length < 10} onClick={async () => {
                if (await act.run(() => api('/api/v2/tpo/outreach/templates', { body: tmpl }))) { setMsg('Outreach template created.'); pushToast('Template created.'); reload(); }
              }}>Save template</Button>
            </div>
          </div>
        </Card>
      )}

      {replyFor && (
        <Card className="border-2 border-brand/35" title={`Record reply from ${replyFor.company}`}>
          <div className="flex flex-col gap-3">
            <Field label="Reply excerpt"><input className={inputCls} value={reply} onChange={e => setReply(e.target.value)} placeholder="Paste key details or visit dates from company reply..." /></Field>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" busy={act.busy} disabled={reply.trim().length < 3} onClick={async () => {
                if (await act.run(() => api(`/api/v2/tpo/outreach/messages/${replyFor.id}/reply`, { body: { excerpt: reply } }))) {
                  setReplyFor(null); setReply(''); pushToast('Company reply recorded.'); reload();
                }
              }}>Save reply</Button>
              <Button kind="secondary" size="sm" onClick={() => setReplyFor(null)}>Cancel</Button>
            </div>
          </div>
        </Card>
      )}

      <Card
        title="Outreach messages"
        actions={data.transport === 'smtp' && data.messages.some((m: any) => m.status === 'queued') ? (
          <Button kind="secondary" size="sm" busy={act.busy} onClick={async () => { const r = await act.run(() => api('/api/v2/tpo/outreach/dispatch', { method: 'POST' })); if (r) { setMsg(r.note); pushToast(r.note); reload(); } }}>Dispatch queued</Button>
        ) : undefined}
      >
        {data.messages.length === 0 ? <Empty>Nothing sent yet. Use the template above to email companies.</Empty> : (
          <Table head={['Company', 'Status', 'Sent / Updated', 'Reply', 'Action']}>
            {data.messages.map((m: any) => {
              const [lbl, cls] = MAIL_STATUS[m.status] ?? [m.status, 'border border-line'];
              return (
                <tr key={m.id}>
                  <Td><span className="font-semibold">{m.company}</span><span className="block text-xs text-muted">{m.to_email}</span></Td>
                  <Td>
                    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{lbl}</span>
                    {m.status === 'failed' && m.error && <span className="mt-0.5 block text-xs text-red-700">{m.error}</span>}
                  </Td>
                  <Td className="text-xs text-muted">{fmtDateTime(m.sentAt)}</Td>
                  <Td className="text-xs">{m.reply_excerpt ?? '—'}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1.5">
                      {m.status === 'failed' && <Button kind="secondary" size="sm" busy={act.busy} onClick={async () => { if (await act.run(() => api(`/api/v2/tpo/outreach/messages/${m.id}/retry`, { method: 'POST' }))) { pushToast('Retrying message...'); reload(); } }}>Retry</Button>}
                      {m.status !== 'replied' && <Button kind="pill" size="sm" onClick={() => { setReplyFor(m); setReply(''); }}>Record reply</Button>}
                    </div>
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>
    </div>
  );
}
