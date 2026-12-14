import { parseSpreadsheetFile } from '../../lib/office-suite';

export interface WorkSheet {
  __rows: string[][];
}

export interface WorkBook {
  SheetNames: string[];
  Sheets: Record<string, WorkSheet>;
}

const cachedByBuf = new WeakMap<ArrayBuffer, WorkBook>();

export function read(data: ArrayBuffer, _opts?: { type?: string }): WorkBook {
  const existing = cachedByBuf.get(data);
  if (existing) return existing;

  // Synchronous fallback for CSV/TSV; for binary .xlsx use parseSpreadsheetFile async helper if needed
  const bytes = new Uint8Array(data);
  const isZip = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;
  if (!isZip) {
    const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    const rows = text
      .split(/\r?\n/)
      .filter((l) => l.length > 0)
      .map((line) => line.split(line.includes('\t') ? '\t' : ','));
    const wb: WorkBook = {
      SheetNames: ['Sheet1'],
      Sheets: { Sheet1: { __rows: rows } },
    };
    cachedByBuf.set(data, wb);
    return wb;
  }

  // Trigger async parse via office-suite and return lightweight placeholder until resolved
  const placeholder: WorkBook = {
    SheetNames: ['Sheet1'],
    Sheets: { Sheet1: { __rows: [['Loading spreadsheet…']] } },
  };
  void parseSpreadsheetFile('workbook.xlsx', bytes)
    .then((sheets) => {
      placeholder.SheetNames = sheets.map((s) => s.name);
      placeholder.Sheets = Object.fromEntries(sheets.map((s) => [s.name, { __rows: s.rows }]));
    })
    .catch(() => {});
  return placeholder;
}

export const utils = {
  sheet_to_json<T = unknown[]>(sheet: WorkSheet, _opts?: { header?: number; defval?: string }): T[] {
    return (sheet?.__rows ?? []) as unknown as T[];
  },
};
