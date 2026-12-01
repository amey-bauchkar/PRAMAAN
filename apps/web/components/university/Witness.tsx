'use client';

import React, { useState } from 'react';
import { Check, ShieldCheck } from 'lucide-react';
import { API_URL } from '@/lib/session';
import { api, fmtDateTime, lpa, useAction, useApi } from '@/lib/api';
import { merkleRoot, rememberState, rememberedState, signText, signingKeyFor, verifyCheckpointSignature, verifyConsistency, witnessTextOf } from '@/lib/ledger';
import { Button, Card, ErrorBox, Field, inputCls, Loading, Notice, PageHeader, pushToast, Table, Td } from '../ui';
import { useMe } from '../WorkspaceShell';

const nostore = { cache: 'no-store' as const };

async function fetchJsonOk(url: string) {
  const r = await fetch(url, nostore);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error ?? `Ledger request failed (HTTP ${r.status}).`);
  return j;
}

async function checkBeforeSigning(userId: string, collegeId: string): Promise<{ checkpoint: any; lines: string[] }> {
  const head = await fetchJsonOk(`${API_URL}/api/public/ledger/${collegeId}`);
  const cp = head.checkpoint;
  const { leaves } = await fetchJsonOk(`${API_URL}/api/public/ledger/${collegeId}/leaves`);
  const hashes: string[] = leaves.map((l: any) => l.leafHash);
  const lines: string[] = [];
  const local = await merkleRoot(hashes.slice(0, cp.size));
  if (hashes.length < cp.size || local !== cp.root) throw new Error('The published fingerprints do not rebuild the signed root. Refusing to sign.');
  lines.push(`Rebuilt Merkle tree from ${cp.size} published fingerprints: matches signed root.`);
  if (head.issuerPublicKeyPem) {
    const ok = await verifyCheckpointSignature(cp, head.issuerPublicKeyPem);
    if (ok === false) throw new Error('Log operator signature is invalid. Refusing to sign.');
    lines.push(ok ? 'Log operator Ed25519 signature verified ✓' : 'Browser cannot verify Ed25519 signature.');
  }
  const seen = await rememberedState(userId, head.origin);
  if (seen) {
    if (seen.size > cp.size) throw new Error(`Log shrank from ${seen.size} to ${cp.size} entries. Refusing to sign.`);
    const c = await fetchJsonOk(`${API_URL}/api/public/ledger/${collegeId}/consistency?from=${seen.size}&to=${cp.size}`);
    if (!c.proof || !(await verifyConsistency(seen.size, cp.size, seen.root, local, c.proof))) {
      throw new Error(`Log history mismatch since last witnessed state (${seen.size} entries). Refusing to sign.`);
    }
    lines.push(`Append-only consistency proven from entry ${seen.size} to ${cp.size} ✓`);
  } else lines.push('First witness from this browser — pinning state locally for future append-only checks.');
  return { checkpoint: cp, lines };
}

export function Witness() {
  const me = useMe();
  const data = useApi('/api/v2/university/witness');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  const [checks, setChecks] = useState<string[] | null>(null);
  const [audit, setAudit] = useState<any>(null);
  const [seed, setSeed] = useState('');
  if (!me) return null;
  if (data.error) return <ErrorBox error={data.error} />;
  if (!data.data) return <Loading />;

  const witness = async (collegeId: string) => {
    setMsg(null); setChecks(null);
    const r = await act.run(async () => {
      const key = await signingKeyFor(me.userId);
      await api('/api/v2/university/witness/key', { body: { publicJwk: key.publicJwk } });
      const server = await api('/api/v2/university/witness/prepare', { body: { collegeId, keyId: key.keyId } });
      const mine = await checkBeforeSigning(me.userId, collegeId);
      if (mine.checkpoint.size !== server.checkpoint.size || mine.checkpoint.root !== server.checkpoint.root) throw new Error('Platform and public data disagree. Refusing to sign.');
      setChecks(mine.lines);
      const at = new Date().toISOString();
      const res = await api('/api/v2/university/witness/cosign', { body: { collegeId, size: mine.checkpoint.size, root: mine.checkpoint.root, keyId: key.keyId, at, signature: await signText(key, witnessTextOf(mine.checkpoint, key.keyId, at)) } });
      await rememberState(me.userId, mine.checkpoint.origin, { size: mine.checkpoint.size, root: mine.checkpoint.root });
      return res;
    });
    if (r) { setMsg(r.message); pushToast('College ledger state cosigned.'); data.reload(); }
  };

  const runAudit = async (collegeId: string) => {
    const s = seed.trim() || Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
    const r = await act.run(() => api('/api/v2/university/witness/audit', { body: { collegeId, seed: s, k: 5 } }));
    if (r) { setAudit(r); pushToast('Random audit complete.'); }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Trust · Cross-college witness" title="Ledger Witness">
        Sign each college&apos;s placement log with an independent university key held in your browser, so a later rewrite of anything you have signed shows up as a mismatch.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      {checks && (
        <Card title="In-browser cryptographic checks passed">
          <ul className="space-y-1.5 text-sm">
            {checks.map(c => <li key={c} className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-ink text-white"><Check className="h-3 w-3" /></span> {c}</li>)}
          </ul>
        </Card>
      )}
      {act.error && <Notice tone="warn">{act.error}</Notice>}

      <Card title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /> Affiliated college ledgers</span>}>
        {data.data.colleges.length === 0 ? <p className="text-sm text-muted">No college under this university has a ledger yet.</p> : (
          <>
            <Table head={['College', 'Entries', 'Last Witnessed', 'Actions']}>
              {data.data.colleges.map((c: any) => (
                <tr key={c.collegeId}>
                  <Td><span className="font-semibold">{c.name}</span><span className="block text-xs text-muted">Operator signed {fmtDateTime(c.signedAt)}</span></Td>
                  <Td className="tabular-nums font-semibold">{c.size}</Td>
                  <Td>
                    {c.upToDate ? <span className="rounded-full bg-ink px-2.5 py-0.5 text-xs font-semibold text-white">Up to date ({c.witnessedSize}) ✓</span>
                      : c.witnessedSize ? <span className="rounded-full bg-accent/25 px-2.5 py-0.5 text-xs font-semibold text-[#14162E]">{c.witnessedSize} · Update ready</span>
                      : <span className="rounded-full border border-line bg-paper px-2.5 py-0.5 text-xs text-muted">Not witnessed yet</span>}
                  </Td>
                  <Td>
                    <span className="flex flex-wrap gap-2">
                      <Button size="sm" busy={act.busy} disabled={c.upToDate} onClick={() => witness(c.collegeId)}>{c.upToDate ? 'Witnessed' : 'Witness state'}</Button>
                      <Button kind="secondary" size="sm" busy={act.busy} onClick={() => runAudit(c.collegeId)}>Audit 5</Button>
                    </span>
                  </Td>
                </tr>
              ))}
            </Table>
            <div className="mt-4 max-w-xs">
              <Field label="Optional audit seed (hex)"><input className={`${inputCls} font-mono text-xs`} value={seed} onChange={e => setSeed(e.target.value)} placeholder="Auto-generated random seed" /></Field>
            </div>
          </>
        )}
      </Card>

      {audit && (
        <Card title="Random sample audit" subtitle={`Seed ${audit.seed} · Root ${String(audit.treeRoot).slice(0, 12)}…`}>
          <Table head={['Entry', 'Company', 'Role', 'CTC', 'Domain', 'Signatures']}>
            {audit.sample.map((s: any) => (
              <tr key={s.seq}>
                <Td className="tabular-nums">{s.seq}</Td>
                <Td>{s.company}</Td>
                <Td>{s.role}</Td>
                <Td className="tabular-nums">{lpa(s.ctcInr)}</Td>
                <Td>{s.recruiterDomain ?? 'Unverified'}</Td>
                <Td>{s.recruiterSignatureValid && s.studentSignatureValid ? <span className="font-semibold text-ink">Both valid ✓</span> : <span className="font-semibold text-red-700">Mismatch ✕</span>}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
