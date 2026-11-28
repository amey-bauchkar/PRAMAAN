'use client';

import Link from 'next/link';
import React from 'react';
import { groupedModulesFor, WORKSPACES, WorkspaceKey } from '@/lib/workspaces';
import { useMe } from './WorkspaceShell';
import { StudentHome } from './student/StudentHome';
import { TpoHome } from './tpo/TpoHome';
import { RecruiterHome } from './recruiter/RecruiterHome';
import { UniversityHome } from './university/UniversityHome';

export function Overview({ workspace }: { workspace: WorkspaceKey }) {
  const me = useMe();
  const def = WORKSPACES[workspace];
  const groups = groupedModulesFor(workspace, me?.role ?? null);

  return (
    <div className="flex flex-col gap-8">
      <div className="border-b border-line/70 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-brand">{def.title} Workspace</p>
        <h1 className="mt-1 font-display text-4xl font-light">{def.title} Overview</h1>
        <p className="mt-1.5 text-muted">{def.audience}</p>
      </div>

      {workspace === 'student' && <StudentHome />}
      {workspace === 'tpo' && <TpoHome />}
      {workspace === 'recruiter' && <RecruiterHome />}
      {workspace === 'university' && <UniversityHome />}

      <div className="flex flex-col gap-6">
        {groups.map(g => (
          <section key={g.group} className="flex flex-col gap-3">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">{g.group}</h2>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {g.modules.map(m => (
                <li key={m.slug}>
                  <Link href={`/${workspace}/${m.slug}`} className="group flex h-full flex-col justify-between gap-2 rounded-2xl border border-line bg-card p-5 transition hover:border-brand">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-lg font-medium">{m.title}</span>
                        <span className="rounded-full border border-line bg-paper px-2 py-0.5 text-[11px] font-semibold text-muted">{m.req}</span>
                      </div>
                      <p className="mt-1.5 text-sm text-muted">{m.summary}</p>
                    </div>
                    <span className="text-xs font-semibold text-brand opacity-80 transition group-hover:translate-x-0.5 group-hover:opacity-100">Open →</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
