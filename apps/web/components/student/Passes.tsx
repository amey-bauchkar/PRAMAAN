'use client';

import Link from 'next/link';
import QRCode from 'qrcode';
import React, { useEffect, useState } from 'react';
import { Copy, QrCode, ShieldCheck } from 'lucide-react';
import { api, fmtDate, useAction, useApi } from '@/lib/api';
import { claimsOf, decodeRequest, holderKey, listPasses, present, savePass, StoredPass } from '@/lib/wallet';
import { Button, Card, Empty, ErrorBox, Field, inputCls, Notice, PageHeader, pushToast } from '../ui';

const LABELS: Record<string, string> = { name: 'Your name', branch: 'Your branch', graduating_year: 'Graduating year', cgpa: 'Your exact CGPA' };

/**
 * Eligibility Pass wallet: prove to any recruiter (on or off this platform) that you meet a drive's
 * criteria, showing only the facts you choose. Built on SD-JWT (IETF RFC 9901).
 */
export function Passes() {
  const drives = useApi('/api/v2/student/drives');
  const server = useApi('/api/v2/student/passes');
  const act = useAction();
  const [passes, setPasses] = useState<StoredPass[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [reveal, setReveal] = useState<string[]>([]);
  const [code, setCode] = useState('');
  const [presentation, setPresentation] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => { listPasses().then(setPasses); }, []);
  useEffect(() => {
    if (!presentation) { setQrDataUrl(null); return; }
    QRCode.toDataURL(presentation, { width: 180, margin: 1, color: { dark: '#0a0a0a', light: '#ffffff' } })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [presentation]);

  const eligible = (drives.data?.drives ?? []).filter((d: any) => d.decision?.result === 'eligible');
  const serverIds = new Set((server.data ?? []).map((p: any) => p.id));
  const visiblePasses = server.data ? passes.filter(p => serverIds.has(p.id)) : [];
  const revoked = new Set((server.data ?? []).filter((p: any) => p.status === 'revoked').map((p: any) => p.id));

  const issue = async (driveId: string) => {
    const { publicJwk } = await holderKey();
    const r = await act.run(() => api('/api/v2/student/passes', { body: { driveId, holderJwk: publicJwk } }));
    if (!r) return;
    const d = eligible.find((x: any) => x.id === driveId);
    await savePass({ id: r.id, drive: `${d.title} · ${d.company}`, sdJwt: r.sdJwt, expiresAt: r.expiresAt, predicates: r.predicates, exact: r.exact });
    setPasses(await listPasses()); server.reload();
    const text = 'Pass saved in this browser. Your private key stays on this device.';
    setMsg(text); pushToast(text);
  };

  const makePresentation = async (p: StoredPass) => {
    try {
      const req = decodeRequest(code);
      setPresentation(await present(p.sdJwt, reveal, req));
      pushToast('Shareable SD-JWT pass created.');
    } catch (e: any) { act.setError(e.message); }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="Eligibility Pass · RFC 9901"
        title="Prove eligibility without oversharing"
        actions={<Link href="/verify-pass" className="rounded-[14px] border border-line bg-white px-4 py-2 text-sm font-medium hover:border-brand">Open public verifier →</Link>}
      >
        Your college signs what you qualified for. Share a selective-disclosure pass (e.g. &ldquo;CGPA &ge; cutoff: Yes&rdquo;) without exposing exact marks, gender, category, or date of birth.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />

      <Card title="1. Passes ready to issue" subtitle="One click binds a device key held strictly in this browser.">
        {eligible.length === 0 ? (
          <Empty action={<Link href="/student/drives" className="text-xs font-semibold text-brand underline">See drives & fastest unlocks →</Link>}>
            You can issue a pass for any drive you are currently eligible for.
          </Empty>
        ) : (
          <ul className="grid gap-2.5 sm:grid-cols-2">
            {eligible.map((d: any) => (
              <li key={d.id} className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-paper p-3.5 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{d.title}</p>
                  <p className="truncate text-xs text-muted">{d.company}</p>
                </div>
                <Button kind="pill" size="sm" busy={act.busy} onClick={() => issue(d.id)}>Get pass</Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="flex flex-col gap-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">2. Active passes in this browser ({visiblePasses.length})</h2>
        {visiblePasses.length === 0 ? <Empty>No passes issued in this browser yet.</Empty> : visiblePasses.map(p => {
          const claims = claimsOf(p.sdJwt);
          const isRevoked = revoked.has(p.id);
          return (
            <Card
              key={p.id}
              title={<span className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-brand" /> {p.drive}</span>}
              actions={
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${isRevoked ? 'border border-red-600/50 bg-red-600/5 text-red-700' : 'bg-ink text-white'}`}>
                  {isRevoked ? 'Revoked' : `Valid until ${fmtDate(p.expiresAt)}`}
                </span>
              }
            >
              {open !== p.id ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-muted">{claims.length} selective claims available · device-bound P-256 key</p>
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={isRevoked} onClick={() => { setOpen(p.id); setReveal(Object.keys(p.predicates)); setPresentation(null); setCode(''); }}>
                      <QrCode className="h-4 w-4" /> Share with recruiter
                    </Button>
                    {!isRevoked && (
                      <Button kind="danger" size="sm" busy={act.busy} onClick={async () => {
                        if (await act.run(() => api(`/api/v2/student/passes/${p.id}/revoke`, { method: 'POST' }))) {
                          server.reload(); setMsg('Pass cancelled.'); pushToast('Pass revoked.', 'warn');
                        }
                      }}>Cancel pass</Button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <fieldset className="rounded-2xl border border-line bg-paper p-4">
                    <legend className="px-1 text-xs font-semibold uppercase tracking-wider text-brand">Choose what to disclose</legend>
                    <p className="mb-3 text-xs text-muted">Eligibility result, issuing college, and expiry are always shown. Unticked fields stay cryptographically hidden.</p>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {claims.map(c => (
                        <li key={c.name}>
                          <label className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 text-sm transition ${reveal.includes(c.name) ? 'border-brand bg-brand/[0.04]' : 'border-line bg-white'}`}>
                            <input type="checkbox" className="mt-0.5" checked={reveal.includes(c.name)} onChange={e => setReveal(e.target.checked ? [...reveal, c.name] : reveal.filter(x => x !== c.name))} />
                            <span>{LABELS[c.name] ? <><span className="font-semibold">{LABELS[c.name]}</span>: {String(c.value)}</> : <><span className="font-semibold">Meets:</span> {String(c.value)}</>}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  </fieldset>
                  <Field label="Recruiter's one-time request code" hint="Generated by any verifier at /verify-pass (valid for 15 minutes).">
                    <input className={`${inputCls} font-mono text-xs`} placeholder="Paste request code from verifier…" value={code} onChange={e => setCode(e.target.value)} />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button disabled={!code.trim()} onClick={() => makePresentation(p)}>Create verifiable pass</Button>
                    <Button kind="secondary" onClick={() => setOpen(null)}>Close</Button>
                  </div>
                  {presentation && (
                    <div className="grid gap-4 rounded-2xl border-2 border-ink/20 bg-paper p-4 sm:grid-cols-[auto_1fr]">
                      {qrDataUrl && (
                        <div className="flex flex-col items-center justify-center rounded-xl border border-line bg-white p-2">
                          <img src={qrDataUrl} alt="SD-JWT Eligibility Pass QR code" className="h-40 w-40" />
                          <span className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">Scan pass</span>
                        </div>
                      )}
                      <div className="flex min-w-0 flex-col justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold">Ready to share (bound to this verifier request)</p>
                          <textarea readOnly className={`${inputCls} mt-2 w-full font-mono text-xs`} rows={4} value={presentation} onFocus={e => e.currentTarget.select()} />
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Button kind="secondary" size="sm" onClick={() => navigator.clipboard.writeText(presentation).then(() => pushToast('Pass token copied.'))}>
                            <Copy className="h-3.5 w-3.5" /> Copy token
                          </Button>
                          <Link href="/verify-pass" className="text-xs font-semibold text-brand underline">Test in public verifier →</Link>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
