'use client';

import React, { useState } from 'react';
import { Copy, FileCheck, GitBranch, Trophy } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { DEMO_MODE } from '@/lib/session';
import { ImportedCode } from './ImportedCode';
import { GitHubRepos } from './GitHubRepos';
import { Button, Card, ErrorBox, Field, inputCls, Notice, PageHeader, pushToast, Table, Td } from '../ui';

const SUB_STATUS: Record<string, [string, string]> = {
  submitted: ['Waiting review', 'bg-accent/25 text-[#14162E]'],
  accepted: ['Accepted ✓', 'bg-ink text-white'],
  rejected: ['Needs revision', 'border border-red-600/60 bg-red-600/5 text-red-700'],
};

export function Import() {
  const profile = useApi('/api/v2/student/profile');
  const subs = useApi('/api/v2/student/evidence');
  const privacy = useApi('/api/v2/student/privacy');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [codeKey, setCodeKey] = useState(0);
  const [provider, setProvider] = useState<'leetcode' | 'codeforces'>('leetcode');
  const [handle, setHandle] = useState('');
  const [pending, setPending] = useState<{ token: string; instructions: string } | null>(null);
  const [ev, setEv] = useState({ kind: 'certificate', skillSlug: '', title: '', details: '', link: '' });
  const [skillQ, setSkillQ] = useState('');
  const [skillHits, setSkillHits] = useState<any[]>([]);

  const repoConsent = privacy.data?.purposes.find((p: any) => p.code === 'repo_verification');

  const link = async () => {
    const r = await act.run(() => api('/api/v2/student/external-profiles', { body: { provider, handle } }));
    if (r) { setPending(r); pushToast('Verification code ready.'); }
  };
  const verify = async () => {
    const r = await act.run(() => api(`/api/v2/student/external-profiles/${provider}/verify`, { method: 'POST' }));
    if (r) {
      const text = r.verified ? `${r.note} ${r.skill} ${r.next}` : r.note;
      setMsg(text); pushToast(text, r.verified ? 'success' : 'warn');
      if (r.verified) setPending(null);
      profile.reload();
    }
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await act.run(() => api('/api/v2/student/evidence', { body: ev }));
    if (r) {
      setMsg(r.message); pushToast(r.message);
      setEv({ kind: 'certificate', skillSlug: '', title: '', details: '', link: '' }); setSkillQ(''); subs.reload();
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="ST-02" title="Add Your Work">
        Read-only and revocable at any time. No GitHub? Lab work, certificates, and competition results qualify you on equal footing.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card
          title={<span className="flex items-center gap-2"><GitBranch className="h-5 w-5 text-brand" /> GitHub Repositories</span>}
          actions={<span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs font-semibold">Awards L1 Code-Backed</span>}
        >
          <p className="text-sm">
            Repository consent:{' '}
            <span className={`ml-1 inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${repoConsent?.active ? 'bg-ink text-white' : 'border border-line bg-paper text-muted'}`}>
              {repoConsent?.active ? `Active since ${fmtDate(repoConsent.grantedAt)}` : 'Not given'}
            </span>
          </p>
          <p className="mt-2 text-sm text-muted">Pick exact repos to share. We inspect files at one commit hash and never execute your code on our servers. Revoke anytime in Privacy & Consent.</p>
          <div className="mt-3 flex flex-col gap-3">
            {DEMO_MODE
              ? <Notice>Demo: GitHub OAuth uses preloaded sample code (Rahul&apos;s canteen app), labelled clearly wherever shown.</Notice>
              : <GitHubRepos onDone={() => { profile.reload(); setCodeKey(k => k + 1); }} />}
            <ImportedCode key={codeKey} onDone={profile.reload} />
          </div>
        </Card>

        <Card
          title={<span className="flex items-center gap-2"><Trophy className="h-5 w-5 text-brand" /> LeetCode & Codeforces</span>}
          actions={<span className="rounded-full border border-brand/35 bg-brand/5 px-2.5 py-0.5 text-xs font-semibold text-brand">Awards Signal Found</span>}
        >
          {!pending ? (
            <div className="flex flex-col gap-3">
              <Field label="Platform">
                <select className={inputCls} value={provider} onChange={e => setProvider(e.target.value as any)}>
                  <option value="leetcode">LeetCode</option>
                  <option value="codeforces">Codeforces</option>
                </select>
              </Field>
              <Field label="Your public username"><input className={inputCls} value={handle} onChange={e => setHandle(e.target.value)} placeholder={DEMO_MODE ? 'rahul-deshmukh-demo' : 'username'} /></Field>
              <div><Button onClick={link} busy={act.busy} disabled={!handle}>Get ownership code</Button></div>
              <p className="text-xs text-muted">No passwords asked. Paste a one-time token into your public bio to confirm account ownership.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
              <p className="text-sm">{pending.instructions}</p>
              <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-white px-3 py-2.5">
                <span className="font-mono text-base font-semibold tracking-wide">{pending.token}</span>
                <Button kind="secondary" size="sm" onClick={() => navigator.clipboard.writeText(pending.token).then(() => pushToast('Verification code copied.'))}><Copy className="h-3.5 w-3.5" /> Copy</Button>
              </div>
              <div><Button onClick={verify} busy={act.busy}>I&apos;ve added it, check now</Button></div>
              <p className="text-xs text-muted">Linked stats mark the skill as Signal Found; passing a coding test lifts it to Verified.</p>
            </div>
          )}
        </Card>
      </div>

      <Card
        title={<span className="flex items-center gap-2"><FileCheck className="h-5 w-5 text-brand" /> Certificates, lab work or competition results</span>}
        actions={<span className="rounded-full border border-brand/35 bg-brand/10 px-2.5 py-0.5 text-xs font-semibold text-brand">Awards L3 Mentor-Approved</span>}
      >
        <form onSubmit={submit} className="grid gap-3 sm:grid-cols-2">
          <Field label="Type">
            <select className={inputCls} value={ev.kind} onChange={e => setEv({ ...ev, kind: e.target.value })}>
              <option value="certificate">Certificate</option>
              <option value="lab">Lab or hardware work</option>
              <option value="competition">Competition result</option>
            </select>
          </Field>
          <Field label="Skill it proves" hint={ev.skillSlug ? `Selected: ${ev.skillSlug}` : 'Type to search skill catalog'}>
            <input className={inputCls} value={skillQ} placeholder="e.g. Python, SQL, PLC" onChange={async e => { setSkillQ(e.target.value); setSkillHits(e.target.value.length > 1 ? await api(`/api/v2/catalog/skills?q=${encodeURIComponent(e.target.value)}`) : []); }} />
            {skillHits.length > 0 && (
              <ul className="max-h-32 overflow-y-auto rounded-xl border border-line bg-white text-sm font-normal shadow-sm">
                {skillHits.map(s => (
                  <li key={s.slug}><button type="button" className="w-full px-3 py-1.5 text-left hover:bg-brand/10" onClick={() => { setEv({ ...ev, skillSlug: s.slug }); setSkillQ(s.name); setSkillHits([]); }}>{s.name}</button></li>
                ))}
              </ul>
            )}
          </Field>
          <Field label="Title"><input className={inputCls} required value={ev.title} onChange={e => setEv({ ...ev, title: e.target.value })} placeholder="e.g. PLC traffic-light lab, semester 5" /></Field>
          <Field label="Link (optional)"><input className={inputCls} type="url" value={ev.link} onChange={e => setEv({ ...ev, link: e.target.value })} placeholder="https://" /></Field>
          <div className="sm:col-span-2"><Field label="What did you build or achieve?"><textarea className={inputCls} rows={3} value={ev.details} onChange={e => setEv({ ...ev, details: e.target.value })} /></Field></div>
          <div><Button type="submit" busy={act.busy} disabled={!ev.skillSlug || ev.title.length < 3}>Submit to mentor for review</Button></div>
        </form>
      </Card>

      {subs.data?.length > 0 && (
        <Card title="Your submissions">
          <Table head={['Submitted', 'Type', 'Skill', 'Details', 'Status']}>
            {subs.data.map((s: any) => {
              const [label, cls] = SUB_STATUS[s.status] ?? [s.status, 'border border-line'];
              return (
                <tr key={s.id}>
                  <Td>{fmtDate(s.createdAt)}</Td>
                  <Td className="capitalize">{s.kind}</Td>
                  <Td className="font-semibold">{s.skill}</Td>
                  <Td>{s.description}{s.review_note && <span className="mt-0.5 block text-xs text-muted">Mentor: {s.review_note}</span>}</Td>
                  <Td><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{label}</span></Td>
                </tr>
              );
            })}
          </Table>
        </Card>
      )}
    </div>
  );
}
