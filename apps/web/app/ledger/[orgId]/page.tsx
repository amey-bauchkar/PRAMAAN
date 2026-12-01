'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import React, { useEffect, useState } from 'react';
import { Check, ShieldCheck, X } from 'lucide-react';
import { API_URL, DEMO_MODE } from '@/lib/session';
import { Check as LedgerCheck, checkReceipt, keyIdOf, merkleRoot, verifyEcdsa, witnessTextOf, verifyCheckpointSignature, verifyConsistency, verifyInclusion } from '@/lib/ledger';

const KIND: Record<string, string> = { offer_accepted: 'Placements signed by recruiter and student', rule_published: 'Eligibility rule versions published', decisions_published: 'Batches of decisions published' };

function Result({ c }: { c: LedgerCheck }) {
  return (
    <li className="flex items-start gap-3 py-2.5 text-sm">
      <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold ${c.ok === true ? 'bg-ink text-white' : c.ok === false ? 'bg-red-600 text-white' : 'bg-accent text-[#14162E]'}`}>
        {c.ok === true ? <Check className="h-3 w-3" /> : c.ok === false ? <X className="h-3 w-3" /> : '!'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="font-medium text-ink">{c.label}</span>
        {c.detail ? <span className="mt-0.5 block text-xs text-muted">{c.detail}</span> : null}
      </span>
    </li>
  );
}

/** Public placement ledger. No sign-in. Everything below is checked in this browser from public data. */
export default function LedgerPage() {
  const { orgId } = useParams<{ orgId: string }>();
  const [head, setHead] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState<LedgerCheck[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [receiptText, setReceiptText] = useState('');
  const [receiptChecks, setReceiptChecks] = useState<LedgerCheck[] | null>(null);

  useEffect(() => {
    fetch(`${API_URL}/api/public/ledger/${orgId}`, { cache: 'no-store' }).then(async r => { const j = await r.json(); if (!r.ok) throw new Error(j.error); setHead(j); }).catch(e => setError(e.message));
  }, [orgId]);

  const seenKeyFor = (origin: string) => `pramaan-ledger-seen:${origin}`;

  async function fetchJsonOk(url: string) {
    const r = await fetch(url, { cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error ?? `Request failed (HTTP ${r.status}).`);
    return j;
  }

  async function verifyAll() {
    setBusy(true); setChecks(null);
    const out: LedgerCheck[] = [];
    try {
      const fresh = await fetchJsonOk(`${API_URL}/api/public/ledger/${orgId}`);
      setHead(fresh);
      const { leaves, checkpoints } = await fetchJsonOk(`${API_URL}/api/public/ledger/${orgId}/leaves`);
      const hashes: string[] = leaves.map((l: any) => l.leafHash);
      const cp = fresh.checkpoint;
      const seenKey = seenKeyFor(fresh.origin);
      out.push({ label: `Published list holds ${hashes.length} fingerprints covering ${cp.size} signed entries`, ok: hashes.length >= cp.size });
      const localRoot = await merkleRoot(hashes.slice(0, cp.size));
      out.push({ label: 'Recomputed Merkle tree root matches signed checkpoint', ok: localRoot === cp.root, detail: `root ${cp.root.slice(0, 24)}…` });
      if (fresh.issuerPublicKeyPem) {
        const s = await verifyCheckpointSignature(cp, fresh.issuerPublicKeyPem);
        out.push({ label: 'Log operator Ed25519 checkpoint signature valid', ok: s, detail: s === null ? 'Browser lacks Ed25519 WebCrypto support.' : undefined });
      }
      const witnessLines: LedgerCheck[] = [];
      for (const w of (fresh.witnesses ?? []).slice(-3)) {
        const sigOk = await verifyEcdsa(w.publicKey, witnessTextOf({ origin: fresh.origin, size: w.size, root: w.root, at: w.checkpointAt }, w.keyId, w.at), w.signature) && (await keyIdOf(w.publicKey)) === w.keyId;
        const sameHistory = w.size <= hashes.length && (await merkleRoot(hashes.slice(0, w.size))) === w.root;
        witnessLines.push({ label: `${w.name} witnessed first ${w.size} entries — unchanged`, ok: sigOk && sameHistory, detail: !sigOk ? 'Witness signature invalid.' : !sameHistory ? 'Log rewritten after witness!' : `key ${w.keyId} · ${new Date(w.at).toLocaleString('en-IN')}` });
      }
      if (witnessLines.length === 0) out.push({ label: 'No university has witnessed this log yet', ok: null });
      out.push(...witnessLines);
      let allOk = true;
      for (const c of checkpoints.slice(-25)) if ((await merkleRoot(hashes.slice(0, c.size))) !== c.root) allOk = false;
      out.push({ label: `Latest ${Math.min(25, checkpoints.length)} historical checkpoints consistent`, ok: allOk });
      let seen: any = null;
      try { seen = JSON.parse(localStorage.getItem(seenKey) ?? 'null'); } catch { seen = null; }
      if (seen) {
        if (seen.size > cp.size) out.push({ label: `Log shrank since last visit (was ${seen.size}, now ${cp.size})`, ok: false });
        else {
          const c = await fetchJsonOk(`${API_URL}/api/public/ledger/${orgId}/consistency?from=${seen.size}&to=${cp.size}`);
          out.push({ label: `Append-only consistency verified since last visit (${seen.size} → ${cp.size})`, ok: c.proof ? await verifyConsistency(seen.size, cp.size, seen.root, localRoot, c.proof) : false });
        }
      } else out.push({ label: 'First visit: state pinned in this browser for future consistency proofs', ok: true });
      if (out.every(c => c.ok !== false)) { try { localStorage.setItem(seenKey, JSON.stringify({ size: cp.size, root: cp.root })); } catch {} }
    } catch (e: any) {
      out.push({ label: 'Could not reach ledger API', ok: false, detail: e.message });
    }
    setChecks(out); setBusy(false);
  }

  async function checkMine() {
    setReceiptChecks(null);
    try {
      const receipt = JSON.parse(receiptText);
      const res = await checkReceipt(receipt, head?.issuerPublicKeyPem ?? null);
      const p = await fetchJsonOk(`${API_URL}/api/public/ledger/${orgId}/proof?seq=${receipt.seq}`);
      res.push({ label: 'Merkle inclusion proof matches college log', ok: p.leafHash === receipt.leafHash && await verifyInclusion(p.leafHash, p.seq - 1, p.treeSize, p.proof, p.root) });
      setReceiptChecks(res);
    } catch { setReceiptChecks([{ label: 'Not a valid PRAMAAN placement receipt JSON', ok: false }]); }
  }

  if (error) return <main className="mx-auto max-w-xl p-8"><h1 className="font-display text-2xl">Ledger not found</h1><p className="mt-2 text-muted">{error}</p></main>;
  if (!head) return <main className="p-12 text-center text-sm text-muted">Loading ledger…</main>;

  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-12">
      <Link href="/" className="font-display text-2xl font-medium tracking-tight">pramaan<span className="text-brand">.</span></Link>
      <div>
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand"><ShieldCheck className="h-4 w-4" /> Public Verifiable Placement Ledger</p>
        <h1 className="mt-1 font-display text-4xl sm:text-5xl">{head.college}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          A placement counts only when both recruiter and student sign. Published as cryptographic hashes — zero student names or PII. Verify independently right in your browser.
        </p>
      </div>

      {DEMO_MODE && <p className="rounded-2xl border border-line bg-card px-4 py-3 text-xs text-muted">Demo data: college and companies are synthetic; cryptographic checks are real.</p>}

      <section className="grid gap-3 sm:grid-cols-3">
        {Object.entries(head.counts).map(([k, n]) => (
          <div key={k} className="rounded-3xl border border-line bg-card p-5">
            <p className="font-display text-4xl tabular-nums">{String(n)}</p>
            <p className="mt-1 text-xs text-muted">{KIND[k] ?? k}</p>
          </div>
        ))}
      </section>

      <section className="rounded-3xl border border-line bg-card p-6">
        <h2 className="font-display text-xl">1. Verify ledger integrity in your browser</h2>
        <p className="mt-1 text-xs text-muted">Newest signed checkpoint: {head.checkpoint.size} entries · {new Date(head.checkpoint.at).toLocaleString('en-IN')}.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={verifyAll} disabled={busy} className="btn-brand px-5 py-2.5 text-sm font-medium disabled:opacity-60">{busy ? 'Checking…' : 'Check ledger in my browser'}</button>
          <button type="button" onClick={() => { try { localStorage.removeItem(seenKeyFor(head.origin)); } catch {} setChecks(null); }} className="rounded-[14px] border border-line bg-white px-4 py-2.5 text-xs font-semibold hover:border-brand">Reset browser pin</button>
        </div>
        {checks && <ul className="mt-4 divide-y divide-line rounded-2xl border border-line bg-paper px-4">{checks.map(c => <Result key={c.label} c={c} />)}</ul>}
      </section>

      <section className="rounded-3xl border border-line bg-card p-6">
        <h2 className="font-display text-xl">2. Verify an individual placement receipt</h2>
        <p className="mt-1 text-xs text-muted">Paste a student or recruiter receipt JSON to verify both signatures and Merkle inclusion.</p>
        <textarea className="mt-3 w-full rounded-2xl border border-line bg-paper p-3 font-mono text-xs focus:border-brand focus:bg-white focus:outline-none" rows={4} value={receiptText} onChange={e => setReceiptText(e.target.value)} placeholder="Paste receipt JSON here…" />
        <button type="button" onClick={checkMine} disabled={receiptText.length < 20} className="mt-2 rounded-[14px] border border-line bg-white px-4 py-2 text-xs font-semibold hover:border-brand disabled:opacity-50">Verify receipt</button>
        {receiptChecks && <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-paper px-4">{receiptChecks.map(c => <Result key={c.label} c={c} />)}</ul>}
      </section>
    </main>
  );
}
