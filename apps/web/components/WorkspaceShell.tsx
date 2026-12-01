'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { DEMO_MODE, fetchMe, Me, signInAvailable, signOut } from '@/lib/session';
import { groupedModulesFor, WORKSPACES, WorkspaceKey } from '@/lib/workspaces';
import { ToastViewport } from './ui';

const MeContext = createContext<Me | null>(null);
export const useMe = () => useContext(MeContext);

/**
 * Sidebar + header for one workspace, and a navigation gate that sends users to the workspace their
 * role maps to. Authorisation itself is enforced by the API and the database, never by this component.
 */
export function WorkspaceShell({ workspace, children }: { workspace: WorkspaceKey; children: React.ReactNode }) {
  const def = WORKSPACES[workspace];
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!signInAvailable) { router.replace('/login'); return; }
    let cancelled = false;
    fetchMe().then(m => {
      if (cancelled) return;
      if (!m) router.replace('/login');
      else if (m.workspace !== workspace) router.replace(`/${m.workspace}`);
      else setMe(m);
    }).catch(() => { if (!cancelled) router.replace('/login'); });
    return () => { cancelled = true; };
  }, [router, workspace]);

  useEffect(() => setMenuOpen(false), [pathname]);

  if (!me) return <div className="flex min-h-screen items-center justify-center text-muted" aria-busy="true">Signing you in…</div>;

  const groups = groupedModulesFor(workspace, me.role);
  const nav = (
    <nav aria-label={`${def.title} menu`} className="flex flex-col gap-4">
      <NavLink href={`/${workspace}`} active={pathname === `/${workspace}`}>Overview</NavLink>
      {groups.map(g => (
        <div key={g.group} className="flex flex-col gap-1">
          <p className="px-3.5 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.group}</p>
          {g.modules.map(m => (
            <NavLink key={m.slug} href={`/${workspace}/${m.slug}`} active={pathname.startsWith(`/${workspace}/${m.slug}`)}>
              {m.title}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );

  return (
    <MeContext.Provider value={me}>
      <div className="min-h-screen">
        {DEMO_MODE && (
          <div className="no-print bg-accent px-4 py-1.5 text-center text-xs font-semibold text-[#14162E]">
            Demo mode: sample data and a simulated sign-in. No real students.
          </div>
        )}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-line/70 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button type="button" className="rounded-md border border-line px-2 py-1 text-sm lg:hidden" aria-expanded={menuOpen} aria-controls="mobile-nav" onClick={() => setMenuOpen(o => !o)}>Menu</button>
            <Link href={`/${workspace}`} className="font-display text-2xl font-medium tracking-tight">PRAMAAN</Link>
            <span className="hidden pill-nav px-4 py-1.5 text-sm font-medium sm:inline">{def.title}</span>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden rounded-full border border-line bg-card px-3 py-1 text-xs font-semibold capitalize text-muted sm:inline">{me.role.replace(/_/g, ' ')}</span>
            <button type="button" onClick={() => signOut().then(() => router.replace('/login'))} className="rounded-[14px] border border-line px-3.5 py-1.5 font-semibold hover:border-brand">Sign out</button>
          </div>
        </header>
        {menuOpen && <div id="mobile-nav" className="no-print border-b border-line bg-card p-4 lg:hidden">{nav}</div>}
        <div className="mx-auto flex max-w-7xl gap-8 px-4 py-6 sm:px-6">
          <aside className="no-print hidden w-60 shrink-0 lg:block">{nav}</aside>
          <main className="min-w-0 flex-1">
            {pathname !== `/${workspace}` && (
              <div className="no-print mb-3 flex items-center gap-2 text-xs text-muted">
                <Link href={`/${workspace}`} className="font-semibold hover:text-brand hover:underline">← {def.title} Overview</Link>
              </div>
            )}
            {children}
          </main>
        </div>
        <ToastViewport />
      </div>
    </MeContext.Provider>
  );
}

function NavLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link href={href} aria-current={active ? 'page' : undefined} className={`flex items-center justify-between gap-2 rounded-[14px] px-3.5 py-2 text-sm font-medium transition ${active ? 'btn-brand' : 'hover:bg-black/5'}`}>
      <span className="truncate">{children}</span>
    </Link>
  );
}
