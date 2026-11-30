'use client';

import React, { useEffect, useState } from 'react';
import { Check, CheckCircle2, Download, ShieldCheck, X } from 'lucide-react';
import { API_URL } from '@/lib/session';
import { api, lpa, useAction, useApi } from '@/lib/api';
import { checkReceipt, signText, signingKeyFor, Check as LedgerCheck } from '@/lib/ledger';
import { Button, Card, Empty, ErrorBox, Loading, Notice, PageHeader, pushToast } from '../ui';
import { useMe } from '../WorkspaceShell';

/** Shows what a receipt proves, checked here in the browser with the log operator's public key. */
function ReceiptPanel({ receipt, orgId }: { receipt: any; orgId: string }) {
  const [checks, setChecks] = useState<LedgerCheck[] | null>(null);
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const head = await fetch(`${API_URL}/api/public/ledger/${orgId}`, { cache: 'no-store' }).then(r => r.json());
      setChecks(await checkReceipt(receipt, head.issuerPublicKeyPem ?? null));
    } finally { setBusy(false); }
  };
  useEffect(() => { void run(); }, []);
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(receipt, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a'); a.href = url; a.download = `placement-receipt-${receipt.seq}.json`; a.click(); URL.revokeObjectURL(url);
    pushToast('Placement receipt JSON downloaded.');
  };
  return (
    <div className="mt-4 rounded-2xl border border-line bg-paper p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-1.5 font-semibold"><ShieldCheck className="h-4 w-4 text-brand" /> Signed placement receipt · entry #{receipt.seq}</p>
          <p className="mt-1 text-xs text-muted">Holds both the recruiter&apos;s signed offer and your signed acceptance (zero name PII stored in ledger).</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button kind="secondary" size="sm" busy={busy} onClick={run}>Re-verify in browser</Button>
          <Button kind="pill" size="sm" onClick={download}><Download className="h-3.5 w-3.5" /> Receipt JSON</Button>
        </div>
      </div>
      {checks && (
        <ul className="mt-3 divide-y divide-line/60 rounded-xl border border-line/70 bg-white px-3">
          {checks.map(c => (
            <li key={c.label} className="flex items-start gap-2.5 py-2 text-xs">
              <span className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${c.ok === true ? 'bg-ink text-white' : c.ok === false ? 'bg-red-600 text-white' : 'bg-accent text-[#14162E]'}`}>
                {c.ok === true ? <Check className="h-3 w-3" /> : c.ok === false ? <X className="h-3 w-3" /> : '!'}
              </span>
              <span>
                <span className="font-semibold text-ink">{c.label}</span>
                {c.detail ? <span className="block text-muted">{c.detail}</span> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MyOffers() {
  const me = useMe();
  const offers = useApi('/api/v2/student/offers');
  const act = useAction();
  const [msg, setMsg] = useState<string | null>(null);
  if (!me) return null;
  if (offers.error) return <ErrorBox error={offers.error} />;
  if (!offers.data) return <Loading />;

  const accept = async (o: any) => {
    const r = await act.run(async () => {
      const key = await signingKeyFor(me.userId);
      await api('/api/v2/student/keys', { body: { publicJwk: key.publicJwk } });
      const prep = await api(`/api/v2/student/offers/${o.applicationId}/accept/prepare`, { body: { keyId: key.keyId } });
      return api(`/api/v2/student/offers/${o.applicationId}/accept`, { body: { acceptance: prep.acceptance, signature: await signText(key, prep.canonical) } });
    });
    if (r) { setMsg(r.message); pushToast(r.message); offers.reload(); }
  };
  const decline = async (o: any) => {
    if (await act.run(() => api(`/api/v2/student/offers/${o.applicationId}/respond`, { body: { accept: false } }))) {
      setMsg('Offer declined.'); pushToast('Offer declined.', 'warn'); offers.reload();
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader eyebrow="Signed Placements" title="My Offers">
        Recruiter-signed offers appear here. Accept by signing with an in-browser key so your placement becomes independently verifiable on the public ledger.
      </PageHeader>
      {msg && <Notice tone="success">{msg}</Notice>}
      <ErrorBox error={act.error} />
      {offers.data.length === 0 ? <Empty>No offers yet. When a company extends you an offer it will appear here.</Empty> : offers.data.map((o: any) => (
        <Card
          key={o.applicationId}
          title={<span>{o.role}</span>}
          subtitle={<span>{o.company} · <span className="font-semibold text-ink">{lpa(o.ctcInr)}</span></span>}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${o.signed ? 'border border-brand/35 bg-brand/5 text-brand' : 'border border-line bg-paper text-muted'}`}>
                {o.signed ? 'Recruiter signed ✓' : 'Recorded by TPO'}
              </span>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${o.status === 'accepted' ? 'bg-ink text-white' : o.status === 'declined' ? 'border border-red-600/50 text-red-700' : 'bg-accent text-[#14162E]'}`}>
                {o.status === 'accepted' && <CheckCircle2 className="h-3 w-3" />}
                {o.status === 'accepted' ? 'Accepted' : o.status === 'declined' ? 'Declined' : 'Action needed'}
              </span>
            </div>
          }
        >
          {o.needsSignature && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-accent bg-accent/15 p-3.5">
              <p className="text-sm">Accepting signs this offer with your browser key and writes entry proof to the college placement log.</p>
              <div className="flex flex-wrap gap-2">
                <Button busy={act.busy} onClick={() => accept(o)}>Accept and sign</Button>
                <Button kind="secondary" busy={act.busy} onClick={() => decline(o)}>Decline</Button>
              </div>
            </div>
          )}
          {!o.signed && o.status === 'extended' && (
            <Notice>This offer was recorded by the placement office without a recruiter signature, so it cannot produce a cryptographically signed receipt.</Notice>
          )}
          {o.receipt && <ReceiptPanel receipt={o.receipt} orgId={me.orgId} />}
        </Card>
      ))}
    </div>
  );
}
