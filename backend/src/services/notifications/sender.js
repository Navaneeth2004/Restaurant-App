'use strict';
/** The name restaurants see as the sender of notices. Root types their company name; until then it is "Developer". */
const { fail } = require('../../lib/http');
const { clip } = require('../../lib/input');
const settings = require('../../repositories/central/platform-settings.repo');

const KEY = 'company_name';
const DEFAULT = 'Developer';

const name = () => settings.get(KEY) || DEFAULT;

/** An empty name goes back to "Developer". @returns the name now in use */
function setName(raw) {
  const text = clip(raw, 60);
  if (raw !== undefined && raw !== null && typeof raw !== 'string') fail(400, 'The name must be text.');
  if (text) settings.set(KEY, text); else settings.remove(KEY);
  return name();
}

module.exports = { name, setName };
