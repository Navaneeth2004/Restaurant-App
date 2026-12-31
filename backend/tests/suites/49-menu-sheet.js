'use strict';
/** Suite: adding menu items from a spreadsheet (.csv or .xlsx): the preview, what is skipped and why, and the real import */
const AdmZip = require('adm-zip');
const { makeRestaurant } = require('../helpers');

/** A minimal .xlsx with one sheet: strings are inline, numbers are plain. */
function xlsx(rows) {
  const col = (i) => String.fromCharCode(65 + i);
  const cells = (row, r) => row.map((v, i) => (typeof v === 'number'
    ? `<c r="${col(i)}${r}"><v>${v}</v></c>`
    : `<c r="${col(i)}${r}" t="inlineStr"><is><t>${String(v).replace(/&/g, '&amp;')}</t></is></c>`)).join('');
  const zip = new AdmZip();
  zip.addFile('xl/workbook.xml', Buffer.from('<workbook><sheets><sheet name="Menu" sheetId="1" r:id="rId1"/></sheets></workbook>'));
  zip.addFile('xl/_rels/workbook.xml.rels', Buffer.from('<Relationships><Relationship Id="rId1" Type="x" Target="worksheets/sheet1.xml"/></Relationships>'));
  zip.addFile('xl/worksheets/sheet1.xml', Buffer.from(`<worksheet><sheetData>${rows.map((row, i) => `<row r="${i + 1}">${cells(row, i + 1)}</row>`).join('')}</sheetData></worksheet>`));
  return zip.toBuffer();
}

module.exports = async (t) => {
  const { base, check, Client } = t;
  let r;

  console.log('\n[menu from a spreadsheet]');
  const R = new Client(base);
  await t.rootLogin(R);
  const X = await makeRestaurant(t, R, '49');
  const A = X.A;
  const send = (name, data, mode = '') => {
    const fd = new FormData();
    fd.append('sheet', new Blob([data]), name);
    return A.call('POST', `/api/export/menu/sheet${mode}`, fd);
  };
  const menuNames = async () => (await A.get('/api/menu')).data.map(m => m.name);

  const csv = [
    'Category,Name,Price,GST,Sold by,Portions,Open price max,Available,Add-on groups',
    'Starters,Paneer Tikka,240,5,,,,yes,',
    'Soups,"Soup, hot",90,,,,,,',
    'Mains,Biryani,,,,Half=120; Full=200@1,,,',
    'Mains,Fish,600,,weight,,,,',
    'Drinks,Whisky,300,none,,,,,',
    'Mains,Odd job,,,,,500,,',
    'Mains,No price,,,,,,,',
    'Mains,Bad portion,100,,,Big,,,',
    'Starters,Paneer Tikka,240,,,,,,',
    ',No category,50,,,,,,',
    'Mains,Ghost group,80,,,,,,Nothing here',
  ].join('\n');

  r = await send('menu.csv', csv);
  check('the preview says what would be added', r.status === 200 && r.data.items_to_add === 7, r);
  check('and which new categories it would create', r.data.new_categories.includes('Soups'), r.data);
  const why = (name) => (r.data.skipped.find(s => s.name === name) || {}).reason || '';
  check('an item with no price is skipped with a reason', /price/i.test(why('No price')), r.data.skipped);
  check('a badly written portion is skipped', /Half=120|portion/i.test(why('Bad portion')), r.data.skipped);
  check('an item listed twice is skipped', /twice/i.test(why('Paneer Tikka')), r.data.skipped);
  check('an item with no category is skipped', /category/i.test(why('No category')), r.data.skipped);
  check('the row number is the row in the sheet', r.data.skipped.find(s => s.name === 'No price').row === 8, r.data.skipped);
  check('an add-on group that does not exist is only a warning', r.data.warnings.some(w => /Nothing here/.test(w.text)) && r.data.items_to_add === 7, r.data.warnings);
  check('a preview writes nothing', !(await menuNames()).includes('Paneer Tikka'));

  r = await send('menu.csv', csv, '?mode=import');
  check('the import adds the items', r.status === 200 && r.data.success && r.data.items_added === 7 && r.data.categories_added >= 1, r);
  const menu = (await A.get('/api/menu')).data;
  const item = (n) => menu.find(m => m.name === n);
  check('a quoted comma stays in the name', !!item('Soup, hot'), menu.map(m => m.name));
  check('portions are read, and the cheapest is the base price', item('Biryani').variants.length === 2 && item('Biryani').price === 120 && item('Biryani').variants[1].price === 200, item('Biryani'));
  check('sold by weight keeps its unit', item('Fish').sold_by === 'weight' && item('Fish').unit === 'kg', item('Fish'));
  check('"none" means no GST', item('Whisky').tax_mode === 'none', item('Whisky'));
  check('a GST rate is kept', item('Paneer Tikka').tax_percent === 5, item('Paneer Tikka'));
  check('an open price keeps its limit', item('Odd job').open_max === 500, item('Odd job'));
  r = await send('menu.csv', csv, '?mode=import');
  check('sending it again adds nothing new', r.status === 200 && r.data.items_added === 0, r);

  // Excel
  const book = xlsx([['Category', 'Name', 'Price'], ['Sweets', 'Gulab Jamun & Rabri', 80], ['Sweets', 'Jalebi', 60.5]]);
  r = await send('menu.xlsx', book);
  check('an Excel file is read', r.status === 200 && r.data.items_to_add === 2 && r.data.new_categories.includes('Sweets'), r);
  r = await send('menu.xlsx', book, '?mode=import');
  check('and imported, with numbers and text as typed', r.status === 200 && r.data.items_added === 2 && (await menuNames()).includes('Gulab Jamun & Rabri') && (await A.get('/api/menu')).data.find(m => m.name === 'Jalebi').price === 60.5, r);

  // refusals
  r = await send('menu.csv', 'Name,Price\nTea,10');
  check('a sheet without a Category column is refused with the headings it needs', r.status === 400 && /Category/.test(r.data.error), r);
  r = await send('menu.csv', '');
  check('an empty file is refused', r.status === 400, r);
  r = await send('notes.txt', 'Category,Name,Price');
  check('only csv and xlsx files are accepted', r.status === 400, r);
  r = await send('broken.xlsx', 'this is not a zip');
  check('a broken Excel file is refused', r.status === 400, r);
  r = await send('menu.csv', 'Category;Name;Price\nSnacks;Chips;30');
  check('a semicolon-separated file (some Excel setups) is read', r.status === 200 && r.data.items_to_add === 1, r);
};
