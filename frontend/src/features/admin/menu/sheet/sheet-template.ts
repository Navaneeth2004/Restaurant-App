/** A starting sheet: the headings the importer reads, and three example rows (a plain item, an item with portions, an item sold by weight). */
const ROWS: ReadonlyArray<ReadonlyArray<string>> = [
  ['Category', 'Name', 'Price', 'Description', 'Available', 'GST', 'Sold by', 'Unit', 'Open price max', 'Open price min', 'Portions', 'Add-on groups', 'Kitchen', 'Stock', 'Daily start', 'Code'],
  ['Starters', 'Paneer Tikka', '240', 'Grilled paneer', 'yes', '5', '', '', '', '', '', '', '', '', '', 'PT1'],
  ['Mains', 'Biryani', '', '', 'yes', '5', '', '', '', '', 'Half=120; Full=200', '', '', '', '', 'BRY'],
  ['Mains', 'Fish fry', '600', 'Price is per kg', 'yes', '5', 'weight', 'kg', '', '', '', '', '', '', '', ''],
];

const quote = (v: string): string => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV text with a BOM, so Excel opens it with the right characters. */
export const sheetTemplate = (): string => `\uFEFF${ROWS.map(r => r.map(quote).join(',')).join('\r\n')}\r\n`;
