'use client';

import React, { useEffect, useState } from 'react';
import { Copy, Sparkles } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { GITHUB_SIGNIN, githubToken, signInWithGitHub } from '@/lib/session';
import { Button, Card, Empty, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast } from '../ui';

const LEVELS = ['easy', 'medium', 'hard'] as const;
const LEVEL_HELP: Record<string, string> = {
  easy: 'What it is and why: purpose, their own role, the stack',
  medium: 'How it works: a real file or flow, the data, testing, a problem they solved',
  hard: 'Trade-offs: alternatives, 100x load, security, what they would reverse',
};
const LEVEL_STYLE: Record<string, string> = {
  easy: 'border-ink bg-ink text-white',
  medium: 'border-accent bg-accent text-[#14162E]',
  hard: 'border-brand bg-brand text-white',
};
const MAX_PDF = 3 * 1024 * 1024;

type Q = { level: string; question: string; evidence: string | null; lookFor: string[]; followUp: string | null; focus: string; source: 'ai' | 'template' };

function kitAsText(kit: any, candidate: string): string {
  const out = [`Project interview kit: ${candidate}`, `GitHub: https://github.com/${kit.github.login}`, ''];
  for (const p of kit.projects) {
    out.push(`== ${p.name}${p.match ? ` (repository ${p.match.repo})` : ' (no repository found)'} ==`);
    for (const level of LEVELS) {
      const qs: Q[] = (p.questions?.items ?? []).filter((q: Q) => q.level === level);
      if (!qs.length) continue;
      out.push(level.toUpperCase());
      qs.forEach((q, i) => {
        out.push(`${i + 1}. ${q.question}${q.evidence ? `  [${q.evidence}]` : ''}`);
        out.push(`   A good answer covers: ${q.lookFor.join('; ')}`);
        if (q.followUp) out.push(`   Follow-up: ${q.followUp}`);
      });
    }
    out.push('');
  }
  return out.join('\n');
}

export function InterviewKit() {
  const drives = useApi('/api/v2/recruiter/drives');
  const [driveId, setDriveId] = useState('');
  const cands = useApi(driveId ? `/api/v2/recruiter/kit/candidates?driveId=${driveId}` : null);
  const act = useAction();
  const [studentId, setStudentId] = useState('');
  const [profile, setProfile] = useState('');
  const [mode, setMode] = useState<'paste' | 'pdf'>('paste');
  const [resumeText, setResumeText] = useState('');
  const [pdf, setPdf] = useState<{ name: string; b64: string } | null>(null);
  const [kit, setKit] = useState<any>(null);
  const [perLevel, setPerLevel] = useState(2);
  const [busyIdx, setBusyIdx] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);
  const [ghToken, setGhToken] = useState<string | null>(null);
  const earlier = useApi(studentId ? `/api/v2/recruiter/kit?studentId=${studentId}` : null);

  useEffect(() => { setGhToken(githubToken()); }, []);
  useEffect(() => { if (drives.data && !driveId && drives.data.drives[0]) setDriveId(drives.data.drives[0].id); }, [drives.data, driveId]);
  useEffect(() => { setStudentId(''); setKit(null); }, [driveId]);

  if (drives.error) return <ErrorBox error={drives.error} />;
  if (!drives.data) return <Loading />;
  if (drives.data.drives.length === 0) return <Empty>You do not have access to any drive yet. The placement office grants access per drive.</Empty>;

  const candidate = cands.data?.candidates.find((c: any) => c.id === studentId)?.name ?? 'Candidate';
  const ready = !!studentId && profile.trim().length > 0 && (mode === 'paste' ? resumeText.trim().length >= 40 : !!pdf);

  const readPdf = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_PDF) { act.setError('That PDF is larger than 3 MB. Paste the Projects section text instead.'); return; }
    const rd = new FileReader();
    rd.onload = () => { const s = String(rd.result); setPdf({ name: f.name, b64: s.slice(s.indexOf(',') + 1) }); act.setError(null); };
    rd.readAsDataURL(f);
  };

  const scan = async () => {
    const r = await act.run(() => api('/api/v2/recruiter/kit/scan', { body: { driveId, studentId, githubProfile: profile, resumeText: mode === 'paste' ? resumeText : '', resumePdfBase64: mode === 'pdf' ? pdf?.b64 : '', githubToken: githubToken() ?? undefined } }));
    if (r) { setKit(r); earlier.reload(); pushToast('Scanned GitHub repositories and matched resume projects.'); }
  };

  const generate = async (index: number) => {
    setBusyIdx(index);
    const r = await act.run(() => api(`/api/v2/recruiter/kit/${kit.id}/questions`, { body: { projectIndex: index, perLevel } }));
    setBusyIdx(null);
    if (r) { setKit((k: any) => ({ ...k, projects: k.projects.map((p: any) => (p.index === index ? { ...p, questions: r.questions } : p)) })); pushToast('Questions drafted.'); }
  };
  const generateAll = async () => { for (const p of kit.projects) await generate(p.index); };
  const open = async (id: string) => { const r = await act.run(() => api(`/api/v2/recruiter/kit/${id}`)); if (r) setKit(r); };
  const copy = async () => { try { await navigator.clipboard.writeText(kitAsText(kit, candidate)); setCopied(true); pushToast('Full interview kit copied.'); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); } };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Grounded viva" title="Project Interview Kit">
        Pick a candidate and provide their GitHub profile + resume. PRAMAAN inspects their public code, matches resume projects to real repos, and drafts code-grounded questions.
      </PageHeader>
      <ErrorBox error={act.error} />

      <Card title="1. Candidate & project sources">
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
            <Field label="Drive"><select className={inputCls} value={driveId} onChange={e => setDriveId(e.target.value)}>{drives.data.drives.map((d: any) => <option key={d.id} value={d.id}>{d.company} · {d.title}</option>)}</select></Field>
            <Field label="Candidate" hint="Shared, eligible or applied students only.">
              <select className={inputCls} value={studentId} onChange={e => { setStudentId(e.target.value); setKit(null); }}>
                <option value="">Choose a candidate…</option>
                {cands.data?.candidates.map((c: any) => <option key={c.id} value={c.id}>{c.name} · {c.branch}</option>)}
              </select>
            </Field>
            <Field label="GitHub profile" hint="Public repositories only (e.g. https://github.com/username)."><input className={inputCls} value={profile} onChange={e => setProfile(e.target.value)} placeholder="https://github.com/username" /></Field>
            <p className="text-xs text-muted">
              {ghToken ? 'Signed in with GitHub ✓' : cands.data?.githubToken === 'server' ? 'Using server GitHub token ✓' : 'Public rate limit applies.'}
              {!ghToken && GITHUB_SIGNIN && <> <button type="button" className="font-semibold text-brand underline" onClick={async () => { act.setError(await signInWithGitHub('/recruiter/interview-kit')); }}>Sign in with GitHub</button></>}
            </p>
          </div>

          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
            <div className="flex gap-1.5 text-xs" role="tablist">
              <button type="button" role="tab" aria-selected={mode === 'paste'} onClick={() => setMode('paste')} className={`rounded-full px-3 py-1 font-semibold ${mode === 'paste' ? 'bg-ink text-white' : 'border border-line bg-white'}`}>Paste resume text</button>
              <button type="button" role="tab" aria-selected={mode === 'pdf'} onClick={() => setMode('pdf')} className={`rounded-full px-3 py-1 font-semibold ${mode === 'pdf' ? 'bg-ink text-white' : 'border border-line bg-white'}`}>Upload PDF</button>
            </div>
            {mode === 'paste'
              ? <Field label="Projects section or full resume"><textarea className={inputCls} rows={9} value={resumeText} onChange={e => setResumeText(e.target.value)} spellCheck={false} placeholder={'PROJECTS\nCampus Cab Share | React, Node.js, MongoDB\n• Ride-sharing app for students…'} /></Field>
              : <Field label="Resume PDF (<= 3 MB)"><input type="file" accept="application/pdf" className={inputCls} onChange={e => readPdf(e.target.files?.[0])} />{pdf && <span className="text-xs text-muted">{pdf.name}</span>}</Field>}
          </div>
        </div>
        <div className="mt-4"><Notice>PII (emails, phone numbers) and code secrets are stripped before sending project excerpts to Groq/Gemini. Nothing is stored if consent is revoked.</Notice></div>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button busy={act.busy && busyIdx === null} disabled={!ready} onClick={scan}><Sparkles className="h-4 w-4" /> Scan and match projects</Button>
          {act.busy && busyIdx === null && <span className="text-xs text-muted">Inspecting GitHub repositories and READMEs…</span>}
        </div>
        {earlier.data?.kits?.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            <span>Previous scans:</span>
            {earlier.data.kits.map((k: any) => <button key={k.id} type="button" className="rounded-full border border-line bg-paper px-2.5 py-0.5 font-semibold text-ink hover:border-brand" onClick={() => open(k.id)}>{k.github} · {fmtDate(k.createdAt)}</button>)}
          </div>
        )}
      </Card>

      {kit && <Result kit={kit} perLevel={perLevel} setPerLevel={setPerLevel} generate={generate} generateAll={generateAll} busyIdx={busyIdx} busy={act.busy} copy={copy} copied={copied} />}
    </div>
  );
}

function Result({ kit, perLevel, setPerLevel, generate, generateAll, busyIdx, busy, copy, copied }: any) {
  const g = kit.github;
  return (
    <>
      <Card title="2. GitHub profile snapshot">
        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="font-semibold">{g.name ?? g.login} <span className="font-normal text-muted">@{g.login} · {g.publicRepos} repos</span></p>
            {g.bio && <p className="mt-1 text-xs text-muted">{g.bio}</p>}
            <p className="mt-2 text-xs">Name check: {g.nameCheck === 'same' ? <span className="font-semibold text-ink">Matches candidate ✓</span> : g.nameCheck === 'different' ? <span className="font-semibold text-red-700">Differs from {g.candidateName}</span> : <span className="text-muted">Not listed</span>}</p>
            <p className="mt-1 text-xs text-muted">Deep-scanned {kit.scan.reposDeep} of {kit.scan.reposTotal} repositories{g.forks ? ` · ${g.forks} forks` : ''}.</p>
          </div>
          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-brand">Top Languages</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {g.topLanguages.length === 0 ? <span className="text-xs text-muted">None listed</span> : g.topLanguages.map((l: any) => (
                <span key={l.name} className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-medium">{l.name} ({l.repos})</span>
              ))}
            </div>
          </div>
        </div>
        {kit.scan.rateLimited && <div className="mt-3"><Notice tone="warn">GitHub API limit truncated part of the scan. Sign in with GitHub for higher quota.</Notice></div>}
      </Card>

      <Card
        title="3. Projects & tailored viva questions"
        actions={
          <span className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1.5 font-semibold">Per level: <select className={`${inputCls} py-1 text-xs`} value={perLevel} onChange={e => setPerLevel(Number(e.target.value))}>{[1, 2, 3, 4].map(n => <option key={n}>{n}</option>)}</select></label>
            <Button size="sm" busy={busy} onClick={generateAll}>Draft all</Button>
            <Button kind="secondary" size="sm" onClick={copy}><Copy className="h-3.5 w-3.5" /> {copied ? 'Copied' : 'Copy kit'}</Button>
          </span>
        }
      >
        <p className="mb-4 text-xs text-muted">Extracted by {kit.extraction && kit.extraction !== 'rules' ? kit.extraction : 'deterministic rules'}. Questions are suggestions — nothing is auto-scored.</p>
        <div className="flex flex-col gap-5">
          {kit.projects.map((p: any) => <Project key={p.index} p={p} generate={generate} busy={busyIdx === p.index} />)}
        </div>
      </Card>
    </>
  );
}

function Project({ p, generate, busy }: { p: any; generate: (i: number) => void; busy: boolean }) {
  const [level, setLevel] = useState<(typeof LEVELS)[number]>('easy');
  const tone = p.status === 'matched' ? 'success' : p.status === 'possible' ? 'info' : 'warn';
  const qs: Q[] = p.questions?.items ?? [];

  return (
    <div className="rounded-3xl border border-line bg-paper p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl font-medium">{p.name}</h3>
          {p.summary && <p className="mt-1 text-sm text-muted">{p.summary}</p>}
          {p.tech.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.tech.map((t: string) => <span key={t} className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[11px] font-medium">{t}</span>)}
            </div>
          )}
        </div>
        <Button kind={p.questions ? 'secondary' : 'primary'} size="sm" busy={busy} onClick={() => generate(p.index)}>{p.questions ? 'Re-draft questions' : 'Draft questions'}</Button>
      </div>

      <div className="mt-3">
        <Notice tone={tone as any}>
          {p.match ? (
            <>
              <b>{p.status === 'matched' ? 'Verified repo match:' : 'Possible match:'}</b> <a className="font-semibold underline" href={p.match.url} target="_blank" rel="noreferrer noopener">{p.match.repo}</a>
              {p.match.fork ? ' (fork)' : ''} · {p.match.language ?? 'unknown'} · {p.match.stars} ★ · updated {fmtDate(p.match.pushedAt)}
              <ul className="mt-1 list-disc pl-5 text-xs">{p.match.reasons.map((r: string, i: number) => <li key={i}>{r}</li>)}</ul>
              <p className="mt-1 text-xs">{p.scanned.files} files{p.scanned.hasTests ? ' · tests ✓' : ''}{p.scanned.hasCI ? ' · CI ✓' : ''}{p.scanned.hasDocker ? ' · Docker ✓' : ''}{p.scanned.commits ? ` · ${p.scanned.commits.byCandidate}/${p.scanned.commits.seen} candidate commits` : ''}.</p>
            </>
          ) : (
            <><b>No matching public repo found.</b> Ask candidate to walk through private repo or code directly. Questions below draw from resume claims.</>
          )}
        </Notice>
      </div>

      {p.questions && (
        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-2" role="tablist">
            {LEVELS.map(l => (
              <button key={l} type="button" role="tab" aria-selected={level === l} onClick={() => setLevel(l)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize transition ${level === l ? LEVEL_STYLE[l] : 'border-line bg-white text-muted hover:text-ink'}`}>
                {l} ({qs.filter(q => q.level === l).length})
              </button>
            ))}
            <span className="text-xs text-muted">{LEVEL_HELP[level]}</span>
          </div>
          <ol className="mt-3 flex flex-col gap-3">
            {qs.filter(q => q.level === level).map((q, i) => (
              <li key={i} className="rounded-2xl border border-line bg-white p-4 text-sm">
                <p className="font-semibold">{i + 1}. {q.question}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span className="rounded-full border border-line bg-paper px-2 py-0.5 font-semibold">{q.source === 'ai' ? 'AI grounded' : 'Template'}</span>
                  {q.evidence ? <span>Ref: <code className="rounded bg-paper px-1.5 py-0.5 font-mono text-[11px]">{q.evidence}</code></span> : 'Project architecture'}
                </div>
                <details className="mt-2.5 text-xs">
                  <summary className="cursor-pointer font-semibold text-brand hover:underline">Strong answer signals &amp; follow-up</summary>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-muted">{q.lookFor.map((l, j) => <li key={j}>{l}</li>)}</ul>
                  {q.followUp && <p className="mt-1.5 text-ink"><b>Follow-up:</b> {q.followUp}</p>}
                </details>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
