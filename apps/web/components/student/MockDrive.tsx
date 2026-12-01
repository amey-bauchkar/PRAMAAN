'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { Button, Card, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';
import { CodeEditor, JudgeResults } from '../code';
import { BarList } from '../charts';
import { Cta } from '@/components/Cta';
import { InterviewResult } from './InterviewResult';
import { ProctorGate } from './ProctorGate';
import { TypingTelemetry } from '@/lib/typing';

export function MockDrive() {
  const id = useSearchParams().get('attempt');
  return id ? <Attempt id={id} /> : <MockHome />;
}

function MockHome() {
  const { data, error } = useApi('/api/v2/student/mock');
  const router = useRouter();
  const act = useAction();
  const [role, setRole] = useState('');
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const start = async () => {
    const r = await act.run(() => api('/api/v2/student/mock/attempts', { body: { role: role || data.roles[0] } }));
    if (r) router.push(`/student/mock-drive?attempt=${r.id}`);
  };
  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="ST-05" title="Practice Drive">
        Three rounds mirroring a real campus drive: Aptitude (30 unique questions), Coding Test (2 problems, 10 marks each with partial credit), and a Role Interview. Passing a round awards Level 2 proof.
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Round 1" value="30 Qs" sub="Quantitative, logical & verbal" />
        <Stat label="Round 2" value="2 Problems" sub="JavaScript or SQL · partial marks" />
        <Stat label="Round 3 + Check" value="Role Viva" sub="Content-scored + explain your code" />
      </div>

      <Card title="Start a new practice drive" subtitle="Select your target role to customize the interview questions.">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Target role">
            <select className={inputCls} value={role || data.roles[0]} onChange={e => setRole(e.target.value)}>{data.roles.map((r: string) => <option key={r}>{r}</option>)}</select>
          </Field>
          <Button busy={act.busy} onClick={start}>Start practice drive</Button>
        </div>
        <ErrorBox error={act.error} />
      </Card>

      {data.attempts.length > 0 && (
        <Card title="Your past & active attempts">
          <Table head={['Started', 'Role', 'Status', 'Score', 'Summary']}>
            {data.attempts.map((a: any) => (
              <tr key={a.id}>
                <Td><Link className="font-semibold text-brand underline" href={`/student/mock-drive?attempt=${a.id}`}>{fmtDate(a.startedAt)}</Link></Td>
                <Td className="font-medium">{a.role}</Td>
                <Td>
                  <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${a.status === 'completed' ? 'bg-ink text-white' : 'bg-accent/25 text-[#14162E]'}`}>
                    {a.status === 'completed' ? 'Completed' : 'In progress'}
                  </span>
                </Td>
                <Td className="tabular-nums font-semibold">{a.totalPercent !== null ? `${a.totalPercent}%` : '—'}</Td>
                <Td className="text-xs text-muted">{a.summary ?? '—'}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}

function Attempt({ id }: { id: string }) {
  const { data, error, reload } = useApi(`/api/v2/student/mock/attempts/${id}`);
  const act = useAction();
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [unansweredOnly, setUnansweredOnly] = useState(false);
  const [code, setCode] = useState<Record<string, string>>({});
  const [runOut, setRunOut] = useState<Record<string, any>>({});
  const [talk, setTalk] = useState<Record<string, string>>({});
  const tel = React.useRef<Record<string, TypingTelemetry>>({});
  const telFor = (pid: string) => (tel.current[pid] ??= new TypingTelemetry());

  useEffect(() => {
    if (data?.machine) setCode(c => Object.keys(c).length ? c : Object.fromEntries(data.machine.map((p: any) => [p.id, p.starter])));
  }, [data]);
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;

  const report = data.report;
  const done = (r: string) => data.rounds.some((x: any) => x.round === r);
  const after = (r: any, label?: string) => { if (r) { if (label) pushToast(label); reload(); } };

  const steps = [
    ['aptitude', '1. Aptitude', done('aptitude')],
    ['machine_test', '2. Coding Test', done('machine_test')],
    ['interview', '3. Interview', done('interview')],
    ['report', '4. Report', !!report],
  ] as const;

  const aptQs = (data.aptitude ?? []) as any[];
  const visibleApt = unansweredOnly ? aptQs.filter(q => answers[q.id] === undefined) : aptQs;
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow={`Practice drive · ${data.role}`} title={report ? 'Practice Drive Report' : 'Practice Drive'}>
        Rounds completed: {data.rounds.map((r: any) => `${r.round.replace('_', ' ')} (${r.score}/${r.maxScore})`).join(' · ') || 'none yet'}
      </PageHeader>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {steps.map(([k, lbl, isDone]) => (
          <div key={k} className={`flex items-center gap-2 rounded-2xl border px-3 py-2 text-xs font-semibold ${isDone ? 'border-ink/25 bg-ink text-white' : 'border-line bg-card text-muted'}`}>
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
            <span>{lbl}</span>
          </div>
        ))}
      </div>

      <ErrorBox error={act.error} />
      {report && <Report report={report} events={data.proctorEvents ?? []} />}
      {data.interviewResult && <InterviewResult attemptId={id} result={data.interviewResult} reviews={data.reviews ?? []} reload={reload} />}

      {!report && data.status === 'in_progress' && data.proctorRequired === false && (
        <Notice>Under-18 protection: camera and test-window controls are off. Answers are still checked for copying, and you will answer a quick explain-your-code check at the end.</Notice>
      )}

      {!report && data.status === 'in_progress' && (
        <Guarded required={data.proctorRequired !== false} attemptId={id} onStarted={reload}>{flush => (
          <div className="flex flex-col gap-5">
            {!done('aptitude') && data.aptitude && (
              <Card
                title={`Round 1 · Aptitude (${aptQs.length} questions)`}
                actions={
                  <div className="flex items-center gap-2">
                    <span className="rounded-full border border-line bg-paper px-3 py-1 text-xs font-semibold tabular-nums">{answeredCount}/{aptQs.length} answered</span>
                    <button type="button" onClick={() => setUnansweredOnly(u => !u)} className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${unansweredOnly ? 'border-brand bg-brand/10 text-brand' : 'border-line bg-paper text-muted'}`}>
                      {unansweredOnly ? 'Showing unanswered' : 'Unanswered only'}
                    </button>
                  </div>
                }
              >
                <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-line/70">
                  <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${aptQs.length ? (answeredCount / aptQs.length) * 100 : 0}%` }} />
                </div>
                <ol className="flex flex-col gap-4">
                  {visibleApt.map((q: any) => {
                    const idx = aptQs.findIndex(x => x.id === q.id);
                    return (
                      <li key={q.id} className="rounded-2xl border border-line/80 bg-paper p-4">
                        <fieldset>
                          <legend className="text-sm font-semibold">
                            {idx + 1}. {q.stem}{' '}
                            <span className="ml-1 rounded-full border border-line bg-white px-2 py-0.5 text-[11px] font-normal text-muted">{q.topic}</span>
                          </legend>
                          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                            {q.options.map((o: string, j: number) => {
                              const picked = answers[q.id] === j;
                              return (
                                <label key={j} className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-sm transition ${picked ? 'border-brand bg-brand/5 font-semibold' : 'border-line bg-white hover:border-brand/60'}`}>
                                  <input type="radio" name={q.id} checked={picked} onChange={() => setAnswers({ ...answers, [q.id]: j })} />
                                  <span>{o}</span>
                                </label>
                              );
                            })}
                          </div>
                        </fieldset>
                      </li>
                    );
                  })}
                </ol>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                  <span className="text-xs text-muted">{answeredCount} of {aptQs.length} answered</span>
                  <Button busy={act.busy} onClick={async () => after(await act.run(async () => { await flush(); return api(`/api/v2/student/mock/attempts/${id}/aptitude`, { body: { answers } }); }), 'Aptitude submitted!')}>Submit aptitude</Button>
                </div>
              </Card>
            )}

            {!done('machine_test') && data.machine && (
              <Card title="Round 2 · Coding test" subtitle="2 problems, 10 marks each with partial credit for passing individual test cases.">
                <div className="flex flex-col gap-6">
                  {data.machine.map((p: any, i: number) => (
                    <div key={p.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-semibold">Problem {i + 1}: {p.title}</h3>
                        <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold">{p.language === 'sql' ? 'SQL' : 'JavaScript'} · {p.marks} marks</span>
                      </div>
                      <p className="text-sm leading-relaxed">{p.statement}</p>
                      {p.schema && <pre className="overflow-x-auto rounded-xl border border-line bg-white p-3 text-xs">{p.schema}</pre>}
                      <CodeEditor label={p.language === 'sql' ? 'Your SQL query (one statement)' : `function ${p.entry}(…)`} value={code[p.id] ?? ''} onChange={v => setCode({ ...code, [p.id]: v })} rows={10} telemetry={data.proctorRequired === false ? undefined : telFor(p.id)} />
                      <div className="flex flex-wrap items-center gap-2">
                        <Button kind="secondary" size="sm" busy={act.busy} onClick={async () => { const r = await act.run(() => api(`/api/v2/student/mock/attempts/${id}/machine/run`, { body: { problemId: p.id, code: code[p.id] } })); if (r) setRunOut({ ...runOut, [p.id]: r }); }}>Run example tests</Button>
                      </div>
                      <JudgeResults outcome={runOut[p.id]} />
                    </div>
                  ))}
                  <div className="flex justify-end">
                    <Button busy={act.busy} onClick={async () => after(await act.run(async () => { await flush(); return api(`/api/v2/student/mock/attempts/${id}/machine/submit`, { body: { solutions: code, typing: data.proctorRequired === false ? undefined : Object.fromEntries(data.machine.map((p: any) => [p.id, telFor(p.id).stats((code[p.id] ?? '').length, (p.starter ?? '').length)])) } }); }), 'Coding test submitted!')}>Submit both answers</Button>
                  </div>
                </div>
              </Card>
            )}

            {!done('interview') && data.interview && (
              <Card title="Round 3 · Role Interview" subtitle="Content-scored from key technical points. No voice/video recorded; ask a mentor for human re-review anytime.">
                <div className="flex flex-col gap-4">
                  {data.interview.map((q: any, i: number) => (
                    <Field key={q.id} label={`${i + 1}. ${q.question}`}>
                      <textarea className={inputCls} rows={4} value={talk[q.id] ?? ''} onChange={e => setTalk({ ...talk, [q.id]: e.target.value })} placeholder="Explain your approach clearly..." />
                    </Field>
                  ))}
                  <div>
                    <Button busy={act.busy} onClick={async () => after(await act.run(async () => { await flush(); return api(`/api/v2/student/mock/attempts/${id}/interview`, { body: { answers: talk } }); }), 'Interview answers submitted!')}>Submit interview</Button>
                  </div>
                </div>
              </Card>
            )}

            {data.defence && <Defence checks={data.defence} attemptId={id} flush={flush} after={(r: any) => after(r, 'Verification complete! Report ready.')} />}
          </div>
        )}</Guarded>
      )}

      {!report && data.aptitudeResult && data.aptitudeResult.score !== undefined && (
        <Card title="Round 1 Aptitude Summary">
          <p className="text-sm"><span className="font-semibold">{data.aptitudeResult.score}/{data.aptitudeResult.maxScore}</span> correct · Weak topics: <span className="text-muted">{(data.aptitudeResult.weakTopics ?? []).join(', ') || 'none'}</span></p>
        </Card>
      )}
    </div>
  );
}

function Report({ report, events }: { report: any; events: any[] }) {
  const weakTopics = Array.isArray(report?.weakTopics) ? report.weakTopics : [];
  const rounds = Array.isArray(report?.rounds) ? report.rounds : [];
  const marksLost = Array.isArray(report?.marksLost) ? report.marksLost : [];
  return (
    <div className="flex flex-col gap-4">
      <Notice tone={weakTopics.length ? 'warn' : 'success'}>
        <span className="font-semibold">{report.summary}</span> Overall score: <span className="font-semibold">{report.totalPercent}%</span>.
      </Notice>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Score per round">
          <BarList items={rounds.map((r: any) => ({ label: r.round === 'machine_test' ? 'Coding test' : r.round[0].toUpperCase() + r.round.slice(1), value: r.percent, detail: `${r.score}/${r.maxScore}` }))} />
        </Card>
        <Card title="Where marks were lost">
          {marksLost.length === 0 ? <p className="text-sm text-muted">No marks lost in the coding test or interview.</p> : (
            <ul className="flex flex-col gap-2 text-sm">
              {marksLost.map((m: any, i: number) => (
                <li key={i} className="rounded-2xl border border-line bg-paper p-3">
                  <span className="font-semibold text-red-700">−{m.marks}</span> <span className="font-semibold capitalize">{m.round.replace('_', ' ')}:</span> {m.description}
                  <span className="mt-0.5 block break-all text-xs text-muted">{m.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {report.integrity && <Integrity integrity={report.integrity} events={events} />}
      {report.withheld?.length > 0 && (
        <Card title="Proof not added automatically">
          <ul className="list-disc space-y-1 pl-5 text-sm">{report.withheld.map((w: any, i: number) => <li key={i}><span className="font-semibold">{w.what}:</span> {w.reason}</li>)}</ul>
          <p className="mt-3 text-xs text-muted">Nothing is rejected automatically — ask your placement officer to review.</p>
        </Card>
      )}
      {report.defence?.length > 0 && (
        <Card title="Explain-your-code results">
          <ul className="list-disc space-y-1 pl-5 text-sm">{report.defence.map((d: any, i: number) => <li key={i}><span className="font-semibold">{d.title}:</span> {d.correct ? 'Answered correctly ✓' : 'Not answered correctly in time'}</li>)}</ul>
        </Card>
      )}
      {report.awarded?.length > 0 && (
        <Card title="New proof added to your profile" className="border-2 border-accent bg-accent/10">
          <ul className="list-disc space-y-1 pl-5 text-sm font-medium">{report.awarded.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul>
        </Card>
      )}
      <div className="flex flex-wrap gap-3">
        <Cta href="/student/learning-path">Build my learning plan →</Cta>
        <Link href="/student/drives" className="rounded-[14px] border border-line bg-white px-4 py-2.5 text-sm font-semibold hover:border-brand">See my drives</Link>
      </div>
    </div>
  );
}

const KIND_LABELS: Record<string, string> = {
  tab_hidden: 'Left the test tab', window_blur: 'Test window lost focus', fullscreen_exit: 'Left full screen', copy_attempt: 'Tried to copy',
  paste_attempt: 'Tried to paste', context_menu: 'Opened the right-click menu', blocked_shortcut: 'Used a blocked shortcut', camera_lost: 'Camera stopped or was covered',
  face_missing: 'Face not visible', multiple_faces: 'More than one face visible', looking_away: 'Looked away from the screen', phone_detected: 'A phone was visible',
  code_bulk_insert: 'Code appeared in one piece', code_little_typing: 'Little typing for the amount of code', code_uniform_typing: 'Unusually even typing rhythm',
};

function Integrity({ integrity, events }: { integrity: any; events: any[] }) {
  const rows = Object.entries(integrity.byKind ?? {}).filter(([k]) => KIND_LABELS[k] && !k.startsWith('code_'));
  const typing = events.filter(e => e.severity === 'review');
  const tone = integrity.status === 'clean' ? 'success' : 'warn';
  return (
    <Card title="Test window record">
      <Notice tone={tone}>{integrity.message}</Notice>
      {rows.length > 0 && <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">{rows.map(([k, n]) => <li key={k}>{KIND_LABELS[k]}: {String(n)}</li>)}</ul>}
      {typing.length > 0 && (
        <div className="mt-3 text-sm">
          <p className="font-semibold">Typing observations (numbers only, for human review)</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{typing.map((e, i) => <li key={i}>{KIND_LABELS[e.kind] ?? e.kind}{e.problem ? ` (${e.problem})` : ''}: {e.why}</li>)}</ul>
          <p className="mt-1 text-xs text-muted">Plain numeric counts only — never an AI-detection score, and never subtracts marks.</p>
        </div>
      )}
    </Card>
  );
}

function Guarded({ required, attemptId, onStarted, children }: { required: boolean; attemptId: string; onStarted: () => void; children: (flush: () => Promise<void>) => React.ReactNode }) {
  if (!required) return <>{children(async () => {})}</>;
  return <ProctorGate attemptId={attemptId} onStarted={onStarted}>{children}</ProctorGate>;
}

function secondsLeft(deadlineAt: string) { return Math.max(0, Math.ceil((new Date(deadlineAt).getTime() - Date.now()) / 1000)); }

function Defence({ checks, attemptId, flush, after }: { checks: any[]; attemptId: string; flush: () => Promise<void>; after: (r: any) => void }) {
  const act = useAction();
  const deadline = checks[0].deadlineAt as string;
  const [left, setLeft] = useState(secondsLeft(deadline));
  const [ans, setAns] = useState<Record<string, string>>({});
  const sent = React.useRef(false);
  const send = React.useCallback(async () => {
    if (sent.current) return;
    sent.current = true;
    await flush();
    const r = await act.run(() => api(`/api/v2/student/mock/attempts/${attemptId}/defence`, { body: { answers: ans } }));
    if (r) after(r.report ?? true); else sent.current = false;
  }, [ans, attemptId, flush, act, after]);
  useEffect(() => { const t = setInterval(() => setLeft(secondsLeft(deadline)), 500); return () => clearInterval(t); }, [deadline]);
  useEffect(() => { if (left === 0) void send(); }, [left, send]);

  return (
    <Card
      className="border-2 border-brand/35"
      title="Last step · Explain your own code"
      actions={
        <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1 text-xs font-semibold tabular-nums text-white">
          <Clock className="h-3.5 w-3.5" /> {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} left
        </span>
      }
    >
      <p className="mb-4 text-sm text-muted">For each problem you solved, trace what your code returns on a hidden test input. One submission while the timer runs.</p>
      <div className="flex flex-col gap-5">
        {checks.map(c => (
          <div key={c.id} className="flex flex-col gap-2 rounded-2xl border border-line bg-paper p-4">
            <h3 className="font-semibold">{c.title}</h3>
            <pre className="overflow-x-auto rounded-xl border border-line bg-white p-3 text-xs">{c.code}</pre>
            {c.kind === 'js'
              ? <p className="text-sm">What does <code className="font-mono font-semibold">{c.entry}({(c.args ?? []).map((a: any) => JSON.stringify(a)).join(', ')})</code> return? Type JSON (e.g. <code className="font-mono">[0, 1]</code> or <code className="font-mono">5</code>).</p>
              : <><p className="text-sm">Your query runs after this setup. How many rows does it return? Type a whole number.</p><pre className="overflow-x-auto rounded-xl border border-line bg-white p-3 text-xs">{c.setup}</pre></>}
            <input className={inputCls} value={ans[c.id] ?? ''} onChange={e => setAns({ ...ans, [c.id]: e.target.value })} aria-label={`Your answer for ${c.title}`} disabled={left === 0} />
          </div>
        ))}
        <div><Button busy={act.busy} disabled={left === 0} onClick={send}>Submit answers</Button></div>
        <ErrorBox error={act.error} />
      </div>
    </Card>
  );
}
