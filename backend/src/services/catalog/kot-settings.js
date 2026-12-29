'use strict';
/** Settings of the kitchen output: screen, printed tickets (KOT) or both, and the paper roll. */
const { fail } = require('../../lib/http');

const RULES = {
  kitchen_output: (v) => (['screen', 'kot', 'both'].includes(v) ? v : fail(400, 'Choose screen, KOT or both.')),
  kot_paper_mm: (v) => (['58', '80'].includes(v) ? v : fail(400, 'The paper roll is 58 mm or 80 mm.')),
};

/** Checks the kitchen-output keys of a settings update, in place. Throws 400 for a bad value. */
function clean(accepted) {
  for (const [key, rule] of Object.entries(RULES)) if (key in accepted) accepted[key] = rule(accepted[key].trim());
}

module.exports = { clean };
