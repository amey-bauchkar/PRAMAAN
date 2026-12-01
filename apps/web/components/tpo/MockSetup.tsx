'use client';

import React, { useState } from 'react';
import { api, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, Field, FilterTabs, inputCls, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';

type MockTab = 'drafts' | 'banks' | 'add';

export function MockSetup() {
  const { data, error, reload } = useApi('/api/v2/tpo/mock-setup');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [role, setRole] = useState('Backend Developer');
  const [tab, setTab] = useState<MockTab>('drafts');
  const [q, setQ] = useState({ topic: 'quantitative', subtopic: '', stem: '', options: ['', '', '', ''], answerIndex: 0, explanation: '' });

  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const drafts = data.interviewQuestions.filter((x: any) => x.status === 'draft');
  const seenRoles = [...new Set(data.interviewQuestions.map((x: any) => x.role_title))] as string[];
  const roles = seenRoles.length > 0 ? seenRoles : ['Backend Developer', 'Data Analyst', 'Software Engineer Trainee', 'Cloud Support Engineer', 'ML Engineer Intern'];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="AD-04" title="Practice Drive Setup">
        Manage aptitude, coding problems, and review AI-drafted interview questions before students see them.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Aptitude bank" value={data.aptitude.reduce((s: number, a: any) => s + a.n, 0)} sub="10 randomized per topic" />
        <Stat label="Coding problems" value={data.problems.length} sub={`Judge: ${data.judge}`} />
        <Stat label="Student attempts" value={`${data.attempts.done} / ${data.attempts.n}`} sub="completed / started" />
      </div>

      <FilterTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'drafts', label: 'Approval Queue', count: drafts.length },
          { value: 'banks', label: 'Question Banks' },
          { value: 'add', label: 'Add Aptitude Q' },
        ]}
      />

      {tab === 'drafts' && (
        <Card
          title={`Interview questions awaiting approval (${drafts.length})`}
          actions={
            <span className="flex items-center gap-2">
              <select aria-label="Role" className={`${inputCls} py-1.5 text-xs`} value={role} onChange={e => setRole(e.target.value)}>
                {roles.map(r => <option key={r}>{r}</option>)}
              </select>
              <Button kind="secondary" size="sm" busy={act.busy} onClick={async () => {
                const r = await act.run(() => api('/api/v2/tpo/mock-setup/interview-questions/draft', { body: { role } }));
                if (r) { const m = `${r.drafted} question(s) drafted for ${role}.`; setMsg(m); pushToast(m); reload(); }
              }}>Draft questions</Button>
            </span>
          }
        >
          {drafts.length === 0 ? <Empty>No drafted interview questions waiting for approval.</Empty> : (
            <ul className="grid gap-3 md:grid-cols-2">
              {drafts.map((d: any) => (
                <li key={d.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-paper p-4 text-sm">
                  <div>
                    <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold">{d.role_title} · {d.topic}</span>
                    <p className="mt-2 font-medium">{d.question}</p>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {d.key_points.map((k: any, i: number) => <span key={i} className="rounded-full bg-white px-2 py-0.5 text-[11px] text-muted border border-line/70">{k.point}</span>)}
                    </div>
                  </div>
                  <div className="flex gap-2 border-t border-line/60 pt-2.5">
                    <Button size="sm" busy={act.busy} onClick={async () => { if (await act.run(() => api(`/api/v2/tpo/mock-setup/interview-questions/${d.id}/status`, { body: { status: 'approved' } }))) { pushToast('Question approved.'); reload(); } }}>Approve</Button>
                    <Button kind="secondary" size="sm" busy={act.busy} onClick={async () => { if (await act.run(() => api(`/api/v2/tpo/mock-setup/interview-questions/${d.id}/status`, { body: { status: 'retired' } }))) { pushToast('Question rejected.', 'warn'); reload(); } }}>Reject</Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      )}

      {tab === 'banks' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Aptitude bank">
            <Table head={['Topic', 'Subtopic', 'Questions']}>
              {data.aptitude.map((a: any) => <tr key={a.topic + a.subtopic}><Td className="capitalize">{a.topic}</Td><Td>{a.subtopic}</Td><Td className="tabular-nums font-semibold">{a.n}</Td></tr>)}
            </Table>
          </Card>
          <Card title="Coding problems">
            <Table head={['Problem', 'Language', 'Hidden tests', 'Marks']}>
              {data.problems.map((p: any) => <tr key={p.id}><Td><span className="font-semibold">{p.title}</span><span className="block text-xs text-muted">{p.topics.join(', ')}</span></Td><Td className="uppercase">{p.language}</Td><Td className="tabular-nums">{p.hidden}</Td><Td className="tabular-nums">{p.marks}</Td></tr>)}
            </Table>
          </Card>
        </div>
      )}

      {tab === 'add' && (
        <Card title="Add an aptitude question">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Topic"><select className={inputCls} value={q.topic} onChange={e => setQ({ ...q, topic: e.target.value })}><option value="quantitative">Quantitative</option><option value="logical">Logical</option><option value="verbal">Verbal</option></select></Field>
            <Field label="Subtopic"><input className={inputCls} value={q.subtopic} onChange={e => setQ({ ...q, subtopic: e.target.value })} placeholder="e.g. percentages" /></Field>
            <div className="sm:col-span-2"><Field label="Question"><textarea className={inputCls} rows={2} value={q.stem} onChange={e => setQ({ ...q, stem: e.target.value })} /></Field></div>
            {q.options.map((o, i) => (
              <Field key={i} label={`Option ${i + 1}${q.answerIndex === i ? ' (correct ✓)' : ''}`}>
                <span className="flex items-center gap-2"><input className={`${inputCls} flex-1`} value={o} onChange={e => setQ({ ...q, options: q.options.map((x, j) => (j === i ? e.target.value : x)) })} />
                  <input type="radio" name="correct" aria-label={`Option ${i + 1} is correct`} checked={q.answerIndex === i} onChange={() => setQ({ ...q, answerIndex: i })} /></span>
              </Field>
            ))}
            <div className="sm:col-span-2"><Field label="Explanation shown after attempt"><input className={inputCls} value={q.explanation} onChange={e => setQ({ ...q, explanation: e.target.value })} /></Field></div>
            <div><Button busy={act.busy} disabled={q.subtopic.trim().length < 2 || q.stem.trim().length < 5 || q.options.some(o => !o.trim())} onClick={async () => { if (await act.run(() => api('/api/v2/tpo/mock-setup/aptitude', { body: { ...q, subtopic: q.subtopic.trim(), stem: q.stem.trim(), options: q.options.map(o => o.trim()), explanation: q.explanation.trim() } }))) { setMsg('Question added to bank.'); pushToast('Question added.'); setQ({ topic: 'quantitative', subtopic: '', stem: '', options: ['', '', '', ''], answerIndex: 0, explanation: '' }); reload(); } }}>Add question</Button></div>
          </div>
        </Card>
      )}
    </div>
  );
}
