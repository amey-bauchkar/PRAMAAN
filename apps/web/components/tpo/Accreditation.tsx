'use client';

import React from 'react';
import { download, fmtInr, useAction, useApi } from '@/lib/api';
import { RecordOutcome } from './AccessAndOutcomes';
import { Button, Card, ErrorBox, Loading, Notice, PageHeader, pushToast, Stat, Table, Td } from '../ui';

export function Accreditation() {
  const { data, error, reload } = useApi('/api/v2/tpo/accreditation');
  const act = useAction();
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const tot = data.total;
  const rows = [...data.rows, tot];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        eyebrow="AD-11 · NAAC Criterion 5.2 & NIRF"
        title="Accreditation Reports"
        actions={
          <>
            <Button busy={act.busy} onClick={() => act.run(() => download('/api/v2/tpo/accreditation/export.xlsx', 'placement-outcomes.xlsx')).then(() => pushToast('Exported Excel file.'))}>Export Excel</Button>
            <Button kind="secondary" busy={act.busy} onClick={() => act.run(() => download('/api/v2/tpo/accreditation/export.csv', 'naac-nirf-placement.csv')).then(() => pushToast('Exported CSV file.'))}>Export CSV</Button>
            <Button kind="secondary" onClick={() => window.print()}>Print / PDF</Button>
          </>
        }
      >
        Accreditation-ready placement, salary, higher studies, and entrepreneurship stats for the 2027 batch. Zero manual spreadsheet assembly.
      </PageHeader>
      <ErrorBox error={act.error} />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat tone="brand" label="Placed overall" value={`${tot.placedPercent}%`} sub={`${tot.placed} of ${tot.graduating} graduating`} />
        <Stat label="Median CTC" value={fmtInr(tot.medianCtcInr)} sub="Verified & reported offers" />
        <Stat label="Highest CTC" value={fmtInr(tot.highestCtcInr)} sub={`Average: ${fmtInr(tot.averageCtcInr)}`} />
        <Stat label="Higher Studies / Startups" value={tot.higherStudies + tot.entrepreneurship} sub={`${tot.higherStudies} higher studies · ${tot.entrepreneurship} startups`} />
      </div>

      <Card title="Branch-wise progression breakdown">
        <Table head={['Branch', 'Graduating', 'Placed', 'Placed %', 'Higher studies', 'Startups', 'Median CTC', 'Highest CTC', 'Average CTC']}>
          {rows.map((r: any) => {
            const isTotal = r.branch === 'All branches';
            return (
              <tr key={r.branch} className={isTotal ? 'bg-card font-semibold' : ''}>
                <Td className={isTotal ? 'font-semibold text-brand' : 'font-semibold'}>{r.branch}</Td>
                <Td className="tabular-nums">{r.graduating}</Td>
                <Td className="tabular-nums">{r.placed}</Td>
                <Td className="tabular-nums font-semibold">{r.placedPercent}%</Td>
                <Td className="tabular-nums">{r.higherStudies}</Td>
                <Td className="tabular-nums">{r.entrepreneurship}</Td>
                <Td className="tabular-nums">{fmtInr(r.medianCtcInr)}</Td>
                <Td className="tabular-nums">{fmtInr(r.highestCtcInr)}</Td>
                <Td className="tabular-nums">{fmtInr(r.averageCtcInr)}</Td>
              </tr>
            );
          })}
        </Table>
      </Card>

      <RecordOutcome onDone={reload} />
      <Notice tone="warn"><ul className="list-disc space-y-1 pl-5">{data.notes.map((n: string, i: number) => <li key={i}>{n}</li>)}</ul></Notice>
    </div>
  );
}
