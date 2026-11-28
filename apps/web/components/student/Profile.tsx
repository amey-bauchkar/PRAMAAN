'use client';

import Link from 'next/link';
import React, { useState } from 'react';
import { Award, Copy, Plus, Search } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { Button, Card, Empty, ErrorBox, FilterTabs, inputCls, LinkButton, Loading, Notice, PageHeader, ProofBadge, pushToast, StateBadge, Table, Td } from '../ui';

type ProfileSkillFilter = 'all' | 'verified' | 'unverified' | 'expiring';

export function Profile() {
  const { data, error, loading, reload } = useApi('/api/v2/student/profile');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [tab, setTab] = useState<ProfileSkillFilter>('all');
  const [skillFilter, setSkillFilter] = useState('');

  if (loading && !data) return <Loading />;
  if (error) return <ErrorBox error={error} />;
  const p = data;

  const search = async (v: string) => { setQ(v); setResults(v.length > 1 ? await api(`/api/v2/catalog/skills?q=${encodeURIComponent(v)}`) : []); };
  const claim = async (slug: string) => {
    const r = await act.run(() => api('/api/v2/student/skills/claim', { body: { skillSlug: slug } }));
    if (r) { setMsg(r.message); pushToast(r.message); setQ(''); setResults([]); reload(); }
  };
  const issue = async (id: string) => {
    const r = await act.run(() => api('/api/v2/student/credentials', { body: { studentSkillId: id } }));
    if (r) {
      const m = `Certificate created. Share this link so anyone can check it: ${r.verifyUrl}`;
      setMsg(m); pushToast('Skill certificate issued!'); reload();
    }
  };
  const copyLink = async (url: string) => {
    try { await navigator.clipboard.writeText(url); pushToast('Certificate link copied.'); } catch {}
  };

  const skills = p.skills as any[];
  const verifiedCount = skills.filter(s => s.state === 'verified').length;
  const unverifiedCount = skills.filter(s => s.state !== 'verified').length;
  const expiringCount = skills.filter(s => s.expiresSoon).length;

  const visibleSkills = skills.filter(s => {
    if (tab === 'verified' && s.state !== 'verified') return false;
    if (tab === 'unverified' && s.state === 'verified') return false;
    if (tab === 'expiring' && !s.expiresSoon) return false;
    if (skillFilter.trim() && !`${s.name} ${s.category}`.toLowerCase().includes(skillFilter.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="ST-01"
        title={p.student.name}
        actions={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/student/import" kind="secondary">Add work</LinkButton>
            <LinkButton href="/resume" kind="primary">Generate resume</LinkButton>
          </div>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <span>{p.student.department} · {p.student.college} · Batch of {p.student.graduatingYear}</span>
          {p.student.isMinor && <span className="rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-[#14162E]">Under 18: extra privacy protections apply</span>}
        </div>
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="Academic record" className="flex flex-col justify-between">
          <dl className="grid grid-cols-2 gap-3">
            <div className="rounded-2xl border border-line/70 bg-paper p-3">
              <dt className="text-xs text-muted">CGPA</dt>
              <dd className="mt-0.5 font-display text-2xl tabular-nums">{p.academics.cgpa ?? '—'}</dd>
            </div>
            <div className="rounded-2xl border border-line/70 bg-paper p-3">
              <dt className="text-xs text-muted">Active backlogs</dt>
              <dd className="mt-0.5 font-display text-2xl tabular-nums">{p.academics.activeBacklogs ?? '—'}</dd>
            </div>
            <div className="rounded-2xl border border-line/70 bg-paper p-3">
              <dt className="text-xs text-muted">10th</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{p.academics.tenthPct ? `${p.academics.tenthPct}%` : '—'}</dd>
            </div>
            <div className="rounded-2xl border border-line/70 bg-paper p-3">
              <dt className="text-xs text-muted">{p.academics.diplomaPct ? 'Diploma' : '12th'}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums">{p.academics.diplomaPct ?? p.academics.twelfthPct ?? '—'}%</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-muted">Verified from college records. Ask your placement office to correct mistakes.</p>
        </Card>

        <Card title="Coding profiles" actions={<Link href="/student/import" className="text-xs font-semibold text-brand hover:underline">Manage →</Link>}>
          {p.externalProfiles.length === 0 ? (
            <Empty action={<LinkButton href="/student/import" size="sm">Link profiles</LinkButton>}>
              No coding profiles linked yet.
            </Empty>
          ) : (
            <ul className="flex flex-col gap-2.5 text-sm">
              {p.externalProfiles.map((x: any) => (
                <li key={x.provider} className="rounded-2xl border border-line bg-paper p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold capitalize">{x.provider} <span className="font-normal text-muted">@{x.handle}</span></span>
                    <span className="rounded-full bg-ink px-2 py-0.5 text-[11px] font-semibold capitalize text-white">{x.status}</span>
                  </div>
                  {x.stats && <p className="mt-1 text-xs text-muted">{Object.entries(x.stats).map(([k, v]) => `${k}: ${v}`).join(' · ')}</p>}
                  {x.source === 'demo_fixture' && <p className="mt-0.5 text-[11px] text-muted">(demo fixture)</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Claim a skill">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" />
            <input aria-label="Search skills" className={`${inputCls} w-full pl-9`} placeholder="Search SQL, Docker, AutoCAD…" value={q} onChange={e => search(e.target.value)} />
          </div>
          {results.length > 0 && (
            <ul className="mt-2 max-h-40 divide-y divide-line/60 overflow-y-auto rounded-2xl border border-line bg-paper text-sm">
              {results.map(r => (
                <li key={r.slug}>
                  <button type="button" className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-brand/10" onClick={() => claim(r.slug)}>
                    <span><span className="font-semibold">{r.name}</span> <span className="text-xs text-muted">· {r.category}</span></span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand"><Plus className="h-3.5 w-3.5" /> Add</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs text-muted">New skills start as <span className="font-semibold">Claimed</span> until you add code, pass a test, or get mentor sign-off.</p>
        </Card>
      </div>

      <Card
        title={`Skills (${skills.length})`}
        subtitle={`${verifiedCount} verified · ${unverifiedCount} needing proof`}
        actions={
          <input
            aria-label="Filter your skills"
            className={`${inputCls} w-44 py-1.5 text-xs`}
            placeholder="Filter table…"
            value={skillFilter}
            onChange={e => setSkillFilter(e.target.value)}
          />
        }
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <FilterTabs
            value={tab}
            onChange={setTab}
            options={[
              { value: 'all', label: 'All', count: skills.length },
              { value: 'verified', label: 'Verified', count: verifiedCount },
              { value: 'unverified', label: 'Needs proof', count: unverifiedCount },
              ...(expiringCount > 0 ? [{ value: 'expiring' as ProfileSkillFilter, label: 'Expiring soon', count: expiringCount }] : []),
            ]}
          />
        </div>

        {visibleSkills.length === 0 ? (
          <Empty>No skills match this filter.</Empty>
        ) : (
          <Table head={['Skill', 'Status', 'Proof level', 'Evidence', 'Valid until', 'Action']} caption="Your skills">
            {visibleSkills.map((s: any) => {
              const hasCert = p.credentials.some((c: any) => c.skill === s.name && c.status === 'active');
              return (
                <tr key={s.id}>
                  <Td>
                    <Link href={`/student/proofs?skill=${s.id}`} className="font-semibold hover:text-brand hover:underline">{s.name}</Link>
                    <span className="block text-xs text-muted">{s.category}</span>
                  </Td>
                  <Td><StateBadge state={s.state} /></Td>
                  <Td><ProofBadge level={s.proofLevel} /></Td>
                  <Td className="tabular-nums">{s.evidenceCount}</Td>
                  <Td>
                    {s.state === 'verified' ? (
                      <span className={s.expiresSoon ? 'inline-flex rounded-full bg-accent/25 px-2.5 py-0.5 text-xs font-semibold text-[#14162E]' : 'text-xs text-muted'}>
                        {fmtDate(s.validUntil)}{s.expiresSoon ? ' · Renew soon' : ''}
                      </span>
                    ) : <span className="text-muted">—</span>}
                  </Td>
                  <Td>
                    {s.state === 'verified' ? (
                      hasCert ? (
                        <span className="text-xs font-medium text-muted">Certificate active</span>
                      ) : (
                        <Button kind="pill" size="sm" busy={act.busy} onClick={() => issue(s.id)}>Get certificate</Button>
                      )
                    ) : (
                      <Link href={`/student/proofs?skill=${s.id}`} className="inline-flex items-center rounded-lg border border-brand/25 bg-brand/5 px-2.5 py-1 text-xs font-semibold text-brand hover:bg-brand/15">
                        Prove it →
                      </Link>
                    )}
                  </Td>
                </tr>
              );
            })}
          </Table>
        )}
      </Card>

      {p.credentials.length > 0 && (
        <Card title="Issued skill certificates (Open Badges 3.0)" subtitle="Signed by your college so any employer can verify authenticity offline or online.">
          <div className="grid gap-3 sm:grid-cols-2">
            {p.credentials.map((c: any) => {
              const verifyPath = `/verify/${c.id}`;
              const fullUrl = typeof window !== 'undefined' ? `${window.location.origin}${verifyPath}` : verifyPath;
              return (
                <div key={c.id} className="flex items-start justify-between gap-3 rounded-2xl border border-line bg-paper p-4">
                  <div className="min-w-0">
                    <p className="flex items-center gap-1.5 font-semibold"><Award className="h-4 w-4 text-brand" /> {c.skill}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <ProofBadge level={c.proofLevel} />
                      <span className="text-xs text-muted">Valid until {fmtDate(c.validUntil)}</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button kind="secondary" size="sm" onClick={() => copyLink(fullUrl)} aria-label="Copy link"><Copy className="h-3.5 w-3.5" /></Button>
                    <Link href={verifyPath} className="rounded-[10px] border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-brand hover:border-brand">Verify →</Link>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}
    </div>
  );
}
