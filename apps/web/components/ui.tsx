'use client';

import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Cta } from '@/components/Cta';

export type ToastTone = 'success' | 'warn' | 'error';

export function pushToast(message: string, tone: ToastTone = 'success') {
  if (typeof window === 'undefined' || !message) return;
  window.dispatchEvent(new CustomEvent('pramaan:toast', { detail: { id: Date.now() + Math.random(), message, tone } }));
}

export function ToastViewport() {
  const [items, setItems] = useState<{ id: number; message: string; tone: ToastTone }[]>([]);
  useEffect(() => {
    const onToast = (e: Event) => {
      const detail = (e as CustomEvent).detail as { id: number; message: string; tone: ToastTone };
      setItems(prev => [...prev.slice(-2), detail]);
      setTimeout(() => setItems(prev => prev.filter(x => x.id !== detail.id)), 4200);
    };
    window.addEventListener('pramaan:toast', onToast);
    return () => window.removeEventListener('pramaan:toast', onToast);
  }, []);
  if (items.length === 0) return null;
  const toneCls: Record<ToastTone, string> = {
    success: 'border-ink/20 bg-ink text-white',
    warn: 'border-accent bg-accent text-[#14162E]',
    error: 'border-red-600 bg-red-600 text-white',
  };
  return (
    <div aria-live="polite" className="no-print fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2">
      {items.map(it => (
        <div key={it.id} className={`flex items-start gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg ${toneCls[it.tone]}`}>
          <span className="flex-1 leading-snug">{it.message}</span>
          <button type="button" aria-label="Dismiss" onClick={() => setItems(p => p.filter(x => x.id !== it.id))} className="mt-0.5 opacity-80 hover:opacity-100"><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  );
}

export function PageHeader({ eyebrow, title, children, actions }: { eyebrow?: string; title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-2 flex flex-wrap items-end justify-between gap-4 border-b border-line/70 pb-5">
      <div className="min-w-0 max-w-3xl">
        {eyebrow?.replace(/^[A-Z]{2}-\d+( · )?/, '') && <p className="text-xs font-semibold uppercase tracking-wider text-brand">{eyebrow.replace(/^[A-Z]{2}-\d+( · )?/, '')}</p>}
        <h1 className="mt-1 font-display text-4xl sm:text-5xl">{title}</h1>
        {children && <div className="mt-2 leading-relaxed text-muted">{children}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, subtitle, children, className = '', actions }: { title?: React.ReactNode; subtitle?: React.ReactNode; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={`rounded-3xl border border-line bg-card p-6 ${className}`}>
      {(title || actions || subtitle) && (
        <div className="mb-4 flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            {title && <h2 className="font-display text-xl leading-snug">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
          </div>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

type BtnKind = 'primary' | 'secondary' | 'danger' | 'ghost' | 'pill';
type BtnSize = 'sm' | 'md';
export function Button({ kind = 'primary', size = 'md', busy, children, className = '', ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { kind?: BtnKind; size?: BtnSize; busy?: boolean }) {
  const styles: Record<Exclude<BtnKind, 'primary'>, string> = {
    secondary: 'border border-line bg-paper hover:border-brand hover:bg-white',
    danger: 'border border-red-600/70 text-red-700 hover:bg-red-600/10 dark:text-red-300',
    ghost: 'text-brand hover:bg-brand/10 font-semibold',
    pill: 'border border-brand/25 bg-brand/5 text-brand hover:bg-brand/15 font-semibold',
  };
  if (kind === 'primary') return <Cta size={size === 'sm' ? 'sm' : 'sm'} {...rest} disabled={busy || rest.disabled} className={className}>{busy ? 'Working…' : children}</Cta>;
  const padding = kind === 'ghost'
    ? (size === 'sm' ? 'rounded-lg px-2 py-1 text-xs' : 'rounded-lg px-2.5 py-1.5 text-sm')
    : (size === 'sm' ? 'rounded-[10px] px-3 py-1.5 text-xs' : 'rounded-[14px] px-4 py-2 text-sm');
  return (
    <button {...rest} type={rest.type ?? 'button'} disabled={busy || rest.disabled} className={`inline-flex items-center justify-center gap-1.5 font-medium transition disabled:opacity-50 ${padding} ${styles[kind]} ${className}`}>
      {busy ? 'Working…' : children}
    </button>
  );
}

export function LinkButton({ href, children, kind = 'secondary', size = 'md' }: { href: string; children: React.ReactNode; kind?: 'primary' | 'secondary'; size?: BtnSize }) {
  if (kind === 'primary') return <Cta href={href}>{children}</Cta>;
  const padding = size === 'sm' ? 'rounded-[10px] px-3.5 py-1.5 text-xs' : 'rounded-[14px] px-5 py-2.5 text-sm';
  return (
    <Link href={href} className={`inline-flex items-center justify-center gap-1.5 border border-line bg-white font-medium transition hover:border-brand ${padding}`}>{children}</Link>
  );
}

export function Stat({ label, value, sub, tone = 'default' }: { label: string; value: React.ReactNode; sub?: React.ReactNode; tone?: 'default' | 'brand' | 'warn' }) {
  const toneCls = {
    default: 'border-line bg-card',
    brand: 'border-brand/35 bg-brand/[0.04]',
    warn: 'border-accent bg-accent/15',
  }[tone];
  return (
    <div className={`rounded-3xl border p-5 ${toneCls}`}>
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</p>
      <p className="mt-1.5 font-display text-3xl sm:text-4xl tabular-nums">{value}</p>
      {sub && <p className="mt-1.5 text-xs leading-snug text-muted">{sub}</p>}
    </div>
  );
}

export function FilterTabs<T extends string>({ options, value, onChange }: { options: { value: T; label: string; count?: number }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div role="tablist" className="inline-flex flex-wrap items-center gap-1 rounded-2xl border border-line bg-card p-1">
      {options.map(o => {
        const active = o.value === value;
        return (
          <button key={o.value} type="button" role="tab" aria-selected={active} onClick={() => onChange(o.value)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${active ? 'bg-ink text-white shadow-sm' : 'text-muted hover:text-ink'}`}>
            <span>{o.label}</span>
            {o.count !== undefined && <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${active ? 'bg-white/20 text-white' : 'bg-line/70 text-ink'}`}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

export function Loading({ what = 'Loading' }: { what?: string }) {
  return <p className="py-12 text-center text-sm text-muted" aria-busy="true">{what}…</p>;
}

export function ErrorBox({ error }: { error: string | null }) {
  if (!error) return null;
  return <p role="alert" className="rounded-2xl border border-red-600/35 bg-red-600/10 px-4 py-3 text-sm font-medium text-red-800 dark:text-red-200">{error}</p>;
}

export function Notice({ children, tone = 'info' }: { children: React.ReactNode; tone?: 'info' | 'success' | 'warn' }) {
  const t = {
    info: 'border-brand/30 bg-brand/5 text-ink',
    success: 'border-ink/20 bg-ink/5 text-ink',
    warn: 'border-accent bg-accent/15 text-[#14162E]',
  }[tone];
  return <div role="status" className={`rounded-2xl border px-4 py-3 text-sm leading-relaxed ${t}`}>{children}</div>;
}

export function Empty({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line bg-paper/60 p-8 text-center">
      <p className="max-w-md text-sm text-muted">{children}</p>
      {action}
    </div>
  );
}

/** Skill state badge: the word is always shown, colour is secondary. */
export function StateBadge({ state }: { state: string }) {
  const map: Record<string, [string, string, boolean?]> = {
    claimed: ['Claimed', 'border border-line bg-paper text-muted'],
    observed: ['Signal found', 'border border-brand/40 bg-brand/5 text-brand'],
    evidence_linked: ['Evidence added', 'bg-brand/15 text-brand'],
    verified: ['Verified', 'bg-ink text-white', true],
    expired: ['Expired', 'bg-accent text-[#14162E]'],
    missing: ['Not on profile', 'border border-dashed border-line text-muted'],
  };
  const [label, cls, check] = map[state] ?? [state, 'border border-line'];
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>
      {check && <Check className="h-3 w-3" aria-hidden="true" />}
      {label}
    </span>
  );
}

export const PROOF_LABEL: Record<string, string> = {
  L1_code_backed: 'Level 1 · Code found', L2_assessed: 'Level 2 · Tested', L3_defended: 'Level 3 · Explained', L3_attested: 'Level 3 · Mentor approved',
};
export function ProofBadge({ level }: { level?: string | null }) {
  if (!level) return null;
  const cls = level.startsWith('L3') ? 'border-brand/35 bg-brand/10 text-brand' : level.startsWith('L2') ? 'border-ink/25 bg-paper text-ink' : 'border-line bg-paper text-muted';
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{PROOF_LABEL[level] ?? level}</span>;
}

export function ResultBadge({ result }: { result: string }) {
  const map: Record<string, [string, string]> = {
    eligible: ['Eligible', 'bg-ink text-white'],
    ineligible: ['Not eligible', 'border border-red-600/60 bg-red-600/5 text-red-700 dark:text-red-300'],
    needs_review: ['Needs review', 'bg-accent text-[#14162E]'],
  };
  const [l, c] = map[result] ?? [result, 'border border-line'];
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${c}`}>{l}</span>;
}

export function CheckLine({ passed, children }: { passed: boolean | null; children: React.ReactNode }) {
  const [label, cls] = passed === true ? ['Pass', 'bg-ink/10 text-ink'] : passed === false ? ['Fail', 'bg-red-600/10 text-red-700 dark:text-red-300'] : ['Review', 'bg-accent/25 text-[#14162E]'];
  return (
    <li className="flex items-start gap-3 py-2 text-sm">
      <span className={`mt-0.5 inline-flex w-14 shrink-0 justify-center rounded-full px-2 py-0.5 text-xs font-semibold ${cls}`}>{label}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </li>
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="flex flex-col gap-1.5 text-sm font-semibold">
      <span>{label}</span>
      {children}
      {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
    </label>
  );
}

export const inputCls = 'rounded-xl border border-line bg-paper px-3 py-2 text-sm font-normal transition focus:border-brand focus:bg-white focus:outline-none';

export function Table({ head, children, caption }: { head: React.ReactNode[]; children: React.ReactNode; caption?: string }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-line/70 bg-paper/40">
      <table className="w-full min-w-[480px] text-left text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead><tr className="border-b border-line bg-card/80 text-xs uppercase tracking-wider text-muted">{head.map((h, i) => <th key={i} className="px-3 py-2.5 font-semibold">{h}</th>)}</tr></thead>
        <tbody className="[&>tr:hover]:bg-black/[0.02]">{children}</tbody>
      </table>
    </div>
  );
}
export const Td = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => <td className={`border-b border-line/60 px-3 py-2.5 align-middle ${className}`}>{children}</td>;
