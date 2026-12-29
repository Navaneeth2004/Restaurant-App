'use strict';
/** Everything a brand-new (or factory-reset) restaurant starts with. One source for seed AND reset. */

const DEFAULT_SETTINGS = {
  restaurant_name: 'ABC Restaurant',
  address: '',
  phone: '',
  bill_footer: 'Thank you for dining with us!',
  tax_percent: '5',
  brand_color: '#f97316',
  currency_symbol: '₹',
  logo_url: '',
  kitchen_overdue_mins: '20',
  gstin: '',
  legal_name: '',
  state_name: 'Kerala',
  sac_code: '9963',
  b2b_enabled: 'false',
  admin_lock_config: JSON.stringify({ enabled: false, timeout_mins: 5 }),
  // bill details (printed by the bill style's QR, social, offer and business blocks)
  upi_id: '',
  upi_name: '',
  review_url: '',
  social_handles: '',
  offer_text: '',
  offer_days: '',
  fssai: '',
  // daily closing report by email (local time of day, HH:MM; an empty address means the owner's own email)
  report_email_enabled: 'false',
  report_email_time: '23:00',
  report_email_to: '',
  // portion counts: start the day automatically (HH:MM local) - off until the owner switches it on
  counts_auto_reset: 'false',
  counts_reset_time: '06:00',
  // recipes (optional): the owner's switch for recipes, and whether a dish is marked Sold Out when an ingredient runs out
  recipes_enabled: 'false',
  recipes_auto_soldout: 'false',
  // kitchen output: 'screen' (kitchen display), 'kot' (printed tickets) or 'both'; paper roll 58 or 80 mm; which kinds of ticket are switched off when there is no kitchen list (comma list; with several kitchens each kitchen has its own)
  kitchen_output: 'screen',
  kot_paper_mm: '58',
  kot_off: '',
};

/** Never sent to the browser and never writable through the settings API (invoice_seq = the never-reused invoice counter). */
const SECRET_SETTING_KEYS = new Set(['invoice_seq', 'bill_style', 'bill_style_parcel', 'report_last_sent', 'kot_off', 'counts_last_reset', 'recipes_enabled', 'recipes_auto_soldout']);

const DEFAULT_CATEGORIES = ['Starters', 'Mains', 'Sides', 'Drinks', 'Desserts'];

const DEFAULT_TABLE_COUNT = 8;
const seatsForDefaultTable = (n) => (n <= 4 ? 4 : 6);

const DEFAULT_ITEMS = [
  ['Crispy Wings', 'Fried chicken wings with house sauce', 8.99, 'Starters'],
  ['Chicken Strips', 'Golden fried chicken strips', 7.49, 'Starters'],
  ['Loaded Fries', 'Fries with cheese and jalapeños', 5.99, 'Starters'],
  ['Grilled Chicken', 'Half grilled chicken with herbs', 13.99, 'Mains'],
  ['Chicken Burger', 'Crispy fillet with lettuce and mayo', 11.99, 'Mains'],
  ['Spicy Sandwich', 'Spicy chicken fillet sandwich', 10.49, 'Mains'],
  ['Coleslaw', 'House-made creamy coleslaw', 2.99, 'Sides'],
  ['Garlic Bread', 'Toasted garlic bread', 3.49, 'Sides'],
  ['Cola', '330ml can', 2.49, 'Drinks'],
  ['Lemonade', 'Fresh squeezed lemonade', 2.99, 'Drinks'],
  ['Water', 'Still or sparkling 500ml', 1.49, 'Drinks'],
  ['Chocolate Cake', 'Warm chocolate fudge cake', 5.49, 'Desserts'],
  ['Ice Cream', 'Two scoops of vanilla ice cream', 3.99, 'Desserts'],
];

module.exports = {
  DEFAULT_SETTINGS, SECRET_SETTING_KEYS, DEFAULT_CATEGORIES,
  DEFAULT_TABLE_COUNT, seatsForDefaultTable, DEFAULT_ITEMS,
};
