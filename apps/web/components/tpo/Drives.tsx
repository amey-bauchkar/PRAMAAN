'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { Calendar, Mail, PlusCircle } from 'lucide-react';
import { api, fmtDate, fmtDateTime, lpa, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';
import { NewDrive, ScheduleInterviews } from './DriveSetup';

type DrivesTab = 'calendar' | 'emails' | 'create';

export function Drives() {
  const { data, error, reload } = useApi('/api/v2/tpo/drives');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<DrivesTab>('calendar');
  const [preview, setPreview] = useState<any>(null);
  const [round, setRound] = useState({ driveId: '', title: '', kind: 'interview', startsAt: '', endsAt: '', roomId: '' });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const byDay = new Map<string, any[]>();
  for (const r of data.rounds) { const k = r.startsAt.slice(0, 10); byDay.set(k, [...(byDay.get(k) ?? []), r]); }
  const toIso = (local: string) => (local ? new Date(local).toISOString() : '');
  const notify = (text: string) => { setMsg(text); pushToast(text); };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Schedule · AD-06"
        title="Drives & Calendar"
        actions={
          <Button kind="secondary" onClick={() => setTab('create')}>
            <PlusCircle className="h-4 w-4" /> New drive / round
          </Button>
        }
      >
        One clash-free calendar for company visits, tests, interviews, and offers. Rooms, panels, and students cannot be double-booked.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />
      {data.clashes.map((c: any, i: number) => (
        <Notice key={i} tone="warn"><span className="font-semibold">{c.kind === 'room' ? 'Room clash' : 'Student clash'}:</span> {c.message}</Notice>
      ))}

      <FilterTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'calendar', label: 'Calendar & Drives', count: data.drives.length },
          { value: 'emails', label: 'Company Emails', count: data.inbound.length },
          { value: 'create', label: 'Create & Schedule' },
        ]}
      />

      {tab === 'calendar' && (
        <>
          <Card title={<span className="flex items-center gap-2"><Calendar className="h-5 w-5 text-brand" /> Upcoming schedule</span>}>
            {byDay.size === 0 ? <Empty>No rounds scheduled yet.</Empty> : (
              <div className="flex flex-col gap-4">
                {[...byDay.entries()].sort().map(([day, rs]) => (
                  <div key={day} className="rounded-2xl border border-line bg-paper p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-brand">{fmtDate(day)}</p>
                    <ul className="mt-2.5 flex flex-col gap-2 text-sm">
                      {rs.map((r: any) => (
                        <li key={r.id} className="grid grid-cols-1 gap-1.5 rounded-xl border border-line bg-white px-3.5 py-2.5 sm:grid-cols-[120px_1fr_auto] sm:items-center sm:gap-3">
                          <span className="font-mono text-xs font-semibold tabular-nums text-ink">
                            {new Date(r.startsAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}–{new Date(r.endsAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          <span className="font-medium">{r.drive}: <span className="text-muted">{r.title}</span></span>
                          <span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs text-muted">{r.room ?? 'No room'}</span>
                          {data.slots.some((s: any) => s.roundId === r.id) && (
                            <span className="text-xs text-muted sm:col-span-3">
                              {data.slots.filter((s: any) => s.roundId === r.id).map((s: any) => `${new Date(s.startsAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })} ${s.student} (${s.panel})`).join(' · ')}
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title="All campus drives" subtitle="Open Rules to set eligibility or Applicants to track shortlists.">
            <Table head={['Drive', 'Date', 'CTC', 'Rules', 'Eligible', 'Applied', 'Actions']}>
              {data.drives.map((d: any) => (
                <tr key={d.id}>
                  <Td>
                    <span className="font-semibold">{d.title}</span>
                    <span className="block text-xs text-muted">{d.company} · <span className="capitalize">{d.status}</span></span>
                  </Td>
                  <Td>{fmtDate(d.startsAt)}</Td>
                  <Td className="font-semibold tabular-nums">{lpa(d.ctc)}</Td>
                  <Td>
                    <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-xs">v{d.ruleVersion}</span>
                    {!d.published && <span className="ml-1 text-xs text-muted">(draft)</span>}
                  </Td>
                  <Td className="tabular-nums">{d.eligible}</Td>
                  <Td className="tabular-nums">{d.applications}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-2 text-xs font-semibold">
                      <Link className="text-brand hover:underline" href={`/tpo/rules?drive=${d.id}`}>Rules</Link>
                      <Link className="text-brand hover:underline" href={`/tpo/applications?drive=${d.id}`}>Applicants</Link>
                      {d.status === 'draft' && d.published && (
                        <button type="button" className="text-ink underline" onClick={async () => {
                          if (await act.run(() => api(`/api/v2/tpo/drives/${d.id}/status`, { body: { status: 'scheduled' } }))) {
                            notify('Drive is now scheduled.'); reload();
                          }
                        }}>Schedule</button>
                      )}
                    </div>
                  </Td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      )}

      {tab === 'emails' && (
        <Card title={<span className="flex items-center gap-2"><Mail className="h-5 w-5 text-brand" /> Company emails ({data.inbound.length})</span>} subtitle="Parse a company email to auto-propose clash-free rounds in Proposals.">
          {data.inbound.length === 0 ? <Empty>No inbound company emails yet.</Empty> : (
            <div className="flex flex-col gap-3">
              {data.inbound.map((m: any) => (
                <div key={m.id} className="rounded-2xl border border-line bg-paper p-4 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{m.company ?? m.from_email} · {m.subject}</p>
                    <span className="text-xs text-muted">{fmtDateTime(m.receivedAt)}</span>
                  </div>
                  <p className="mt-2 whitespace-pre-line text-sm text-muted">{m.body}</p>
                  <div className="mt-3">
                    {m.proposal_id ? (
                      <span className="inline-flex items-center gap-2 rounded-full bg-accent/25 px-3 py-1 text-xs font-semibold text-[#14162E]">
                        Suggestion created · <Link className="text-brand underline" href="/tpo/proposals">Review in Proposals →</Link>
                      </span>
                    ) : (
                      <Button size="sm" busy={act.busy} onClick={async () => {
                        const r = await act.run(() => api(`/api/v2/tpo/inbound/${m.id}/propose`, { method: 'POST' }));
                        if (r) { setPreview(r); pushToast('Slot allocation suggested in Proposals.'); reload(); }
                      }}>Read email &amp; suggest slots</Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          {preview && (
            <div className="mt-4">
              <Notice>Visit date detected: <span className="font-semibold">{preview.parsed.date ?? 'not found'}</span>. Suggested slots (waiting in Proposals):</Notice>
              <div className="mt-2">
                <Table head={['Round', 'Time', 'Room']}>
                  {preview.allocations.map((a: any, i: number) => (
                    <tr key={i}><Td>{a.label}</Td><Td>{fmtDateTime(a.start)}–{new Date(a.end).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</Td><Td>{a.roomName ?? <span className="text-red-700">{a.note}</span>}</Td></tr>
                  ))}
                </Table>
              </div>
            </div>
          )}
        </Card>
      )}

      {tab === 'create' && (
        <div className="flex flex-col gap-5">
          <NewDrive data={data} reload={reload} setMsg={notify} />

          <Card title="Add a round to a drive">
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Drive"><select className={inputCls} value={round.driveId} onChange={e => setRound({ ...round, driveId: e.target.value })}><option value="">Choose…</option>{data.drives.filter((d: any) => d.status !== 'completed').map((d: any) => <option key={d.id} value={d.id}>{d.title}</option>)}</select></Field>
              <Field label="Title"><input className={inputCls} value={round.title} onChange={e => setRound({ ...round, title: e.target.value })} placeholder="e.g. Technical Interview" /></Field>
              <Field label="Room"><select className={inputCls} value={round.roomId} onChange={e => setRound({ ...round, roomId: e.target.value })}><option value="">No room</option>{data.rooms.map((r: any) => <option key={r.id} value={r.id}>{r.name} ({r.capacity})</option>)}</select></Field>
              <Field label="Starts"><input type="datetime-local" className={inputCls} value={round.startsAt} onChange={e => setRound({ ...round, startsAt: e.target.value })} /></Field>
              <Field label="Ends"><input type="datetime-local" className={inputCls} value={round.endsAt} onChange={e => setRound({ ...round, endsAt: e.target.value })} /></Field>
              <div className="flex items-end"><Button busy={act.busy} disabled={!round.driveId || !round.title} onClick={async () => {
                const r = await act.run(() => api(`/api/v2/tpo/drives/${round.driveId}/rounds`, { body: { ...round, startsAt: toIso(round.startsAt), endsAt: toIso(round.endsAt), roomId: round.roomId || null } }));
                if (r) { notify('Round added.'); reload(); }
              }}>Add round</Button></div>
            </div>
          </Card>

          <ScheduleInterviews data={data} reload={reload} setMsg={notify} />
        </div>
      )}
    </div>
  );
}
