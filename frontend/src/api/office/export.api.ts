import { request, requestBlob } from '../http';
import { tzOffsetMin } from 'lib/format/local-time';
import type { BillStylesImportResult, Gstr1Preview, Gstr3b, Gstr9, MenuImportResult, RevenueReport, SheetImportResult, SheetReport } from 'types/office/export';

export interface Range { from: string; to: string }
const q = (r: Range) => ({ from: r.from, to: r.to, tz_offset_min: tzOffsetMin() });

export const gstr1Preview = (r: Range, signal?: AbortSignal) => request<Gstr1Preview>('/export/gst/gstr1/preview', { query: q(r), signal });
export const gstr1Download = (r: Range) => requestBlob('/export/gst/gstr1', { query: q(r) });
export const gstr3b = (r: Range, signal?: AbortSignal) => request<Gstr3b>('/export/gst/gstr3b', { query: q(r), signal });
export const gstr9 = (fy: string, signal?: AbortSignal) =>
  request<Gstr9>('/export/gst/gstr9', { query: { fy, tz_offset_min: tzOffsetMin() }, signal });

export const revenueReport = (r: Range, signal?: AbortSignal) => request<RevenueReport>('/export/revenue', { query: q(r), signal });

export const exportMenu = () => requestBlob('/export/menu');
export const importMenuZip = (file: File) => {
  const form = new FormData();
  form.append('menuzip', file);
  return request<MenuImportResult>('/export/menu/import', { method: 'POST', form });
};
const sheetForm = (file: File): FormData => { const form = new FormData(); form.append('sheet', file); return form; };
/** Reads a .csv or .xlsx and says what it would add; nothing is written. */
export const previewMenuSheet = (file: File) => request<SheetReport>('/export/menu/sheet', { method: 'POST', form: sheetForm(file) });
/** Adds the items of the same file. */
export const importMenuSheet = (file: File) => request<SheetImportResult>('/export/menu/sheet', { method: 'POST', query: { mode: 'import' }, form: sheetForm(file) });
export const importMenuJson = (data: unknown) => request<MenuImportResult>('/export/menu/import', { method: 'POST', json: data });

export const exportBillStyles = () => requestBlob('/export/bill-styles');
export const importBillStylesZip = (file: File) => {
  const form = new FormData();
  form.append('stylezip', file);
  return request<BillStylesImportResult>('/export/bill-styles/import', { method: 'POST', form });
};
