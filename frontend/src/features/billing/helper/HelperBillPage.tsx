import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { errorMessage } from 'api/errors';
import { getHelperBill } from 'api/restaurant/print.api';
import type { BillJob } from 'types/restaurant/bill-print';
import BillHeader from '../components/BillHeader';
import BillItems from '../components/BillItems';
import DuplicateStamp from 'features/billing/components/DuplicateStamp';
import BillDocument from '../document/BillDocument';
import { useBillStyleSheet } from '../hooks/useBillStyleSheet';

const READY = 'billReady';

/**
 * The page the print helper opens to print a customer bill (it signs in with its own device key). It draws the bill with the same
 * pieces and the same thermal rules as the bill screen, so the paper looks like the screen. It says it is ready by setting
 * data-bill-ready on the page, once the fonts are loaded; or data-bill-error when it cannot show the bill.
 */
export default function HelperBillPage() {
  const { id = '' } = useParams();
  const [job, setJob] = useState<BillJob | null>(null);
  const root = document.documentElement;
  useBillStyleSheet(job ? job.spec : null, '.bill-print-area', true);

  useEffect(() => {
    root.classList.add('bill-printing');
    const ctrl = new AbortController();
    getHelperBill(id, ctrl.signal).then(setJob).catch((e: unknown) => { if (!ctrl.signal.aborted) root.dataset.billError = errorMessage(e, 'The bill could not be loaded'); });
    return () => { ctrl.abort(); root.classList.remove('bill-printing'); };
  }, [id, root]);

  useEffect(() => {
    if (!job) return;
    void Promise.resolve(document.fonts?.ready).then(() => requestAnimationFrame(() => { root.dataset[READY] = '1'; }));
  }, [job, root]);

  if (!job) return null;
  const { spec, data, classic: c } = job;
  return (
    <div className={`bill-sheet bill-print-area${spec ? ' bill-styled' : ''}`}>
      {job.copy ? <DuplicateStamp copy={job.copy} /> : null}
      {spec && data ? <div className="bill-body bill-items-wrapper"><BillDocument spec={spec} data={data} /></div> : c && (
        <>
          <BillHeader name={c.header.name} address={c.header.address} phone={c.header.phone} logoUrl={c.header.logoUrl ?? undefined}
            tableLabel={c.header.tableLabel} dateStr={c.header.dateStr} timeStr={c.header.timeStr} />
          <div className="bill-body bill-items-wrapper">
            <BillItems items={c.items} totals={c.totals} sym={c.sym} taxPercent={c.taxPercent} footer={c.footer}
              customerGstin={c.customerGstin} customerName={c.customerName} customerPhone={c.customerPhone} />
          </div>
        </>)}
    </div>
  );
}
