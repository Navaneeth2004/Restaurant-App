'use strict';
/** The Windows Firewall rule that lets tablets and phones on the restaurant's network reach the POS (private and work networks only, never public Wi-Fi). */
const { exec } = require('./elevate');

const ruleName = (port) => `Restaurant POS - Port ${port}`;
const LEGACY = 'Node.js POS - Port 4000';   // made by the old ADD_FIREWALL_RULE.bat
const PROGRAM = 'Restaurant POS - Server program';   // the POS program itself, so a change of port needs no new permission
const NAMES = 'Restaurant POS - Name lookup';   // lets tablets ask "where is restaurant.local?" (UDP 5353)
const addNames = [`netsh advfirewall firewall delete rule name="${NAMES}"`, `netsh advfirewall firewall add rule name="${NAMES}" dir=in action=allow protocol=udp localport=5353 profile=private,domain`];

/** The text of a rule when it is switched on and lets traffic in, else ''. */
async function ruleText(name, run) {
  const r = await run('netsh', ['advfirewall', 'firewall', 'show', 'rule', `name=${name}`]);
  return r.code === 0 && /Enabled:\s+Yes/i.test(r.stdout) && /Direction:\s+In/i.test(r.stdout) && /Action:\s+Allow/i.test(r.stdout) ? r.stdout : '';
}
const hasRule = async (name, run) => !!(await ruleText(name, run));

/** The program rule counts only for this program: after the app moved to another folder, the old rule allows nothing. */
async function hasProgramRule(program, run) {
  const text = await ruleText(PROGRAM, run);
  const at = /Program:\s+(.+)/i.exec(text);
  return !!at && at[1].trim().toLowerCase() === program.toLowerCase();
}

/** @returns { open, names } whether a rule for this port is switched on, and one for name lookups (it needs no administrator to look) */
async function status(port, run = exec, program = '') {
  const names = await hasRule(NAMES, run);
  if (await hasRule(ruleName(port), run) || (program && await hasProgramRule(program, run))) return { open: true, names };
  return { open: Number(port) === 4000 && await hasRule(LEGACY, run), names };
}

/** Runs netsh as administrator: Windows asks "Do you want to allow this app to make changes?". @returns the new status */
async function elevated(commands, port, run) {
  const script = Buffer.from(commands.join('\n'), 'utf16le').toString('base64');
  await run('powershell', ['-NoProfile', '-Command',
    `try { Start-Process powershell -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${script}' } catch { exit 1 }`]);
  return status(port, run);
}

const needPort = (port) => { if (!Number.isInteger(Number(port))) throw new Error('The port is not a number.'); return Number(port); };

/** A "Public" network ignores the firewall rule, so a restaurant's own Wi-Fi is set to Private. Only the interface numbers go into the commands. */
const privateCommands = (list = []) => list.filter(n => n.category === 'Public' && Number.isInteger(n.index)).map(n => `Set-NetConnectionProfile -InterfaceIndex ${n.index} -NetworkCategory Private`);

/** Allow this program (not one port) in. The path goes into a command, so anything but a plain path is refused. */
const programRule = (program) => (program && /^[\w :\\.()-]+\.exe$/i.test(program) ? [`netsh advfirewall firewall delete rule name="${PROGRAM}"`, `netsh advfirewall firewall add rule name="${PROGRAM}" dir=in action=allow protocol=tcp program="${program}" profile=private,domain`] : []);

async function open(port, run = exec, publicNetworks = [], program = '') {
  const p = needPort(port); const name = ruleName(p);
  const result = await elevated([
    `netsh advfirewall firewall delete rule name="${name}"`,
    `netsh advfirewall firewall add rule name="${name}" dir=in action=allow protocol=tcp localport=${p} profile=private,domain`,
    ...addNames, ...programRule(program), ...privateCommands(publicNetworks),
  ], p, run);
  if (!result.open) throw new Error('The firewall was not changed. If Windows asked for permission, choose Yes.');
  return result;
}

async function close(port, run = exec) {
  const p = needPort(port);
  const commands = [`netsh advfirewall firewall delete rule name="${ruleName(p)}"`, `netsh advfirewall firewall delete rule name="${NAMES}"`, `netsh advfirewall firewall delete rule name="${PROGRAM}"`];
  if (p === 4000) commands.push(`netsh advfirewall firewall delete rule name="${LEGACY}"`);
  const result = await elevated(commands, p, run);
  if (result.open) throw new Error('The firewall was not changed. If Windows asked for permission, choose Yes.');
  return result;
}

/** Sets the Public networks to Private (one Windows prompt). @returns the networks afterwards */
async function makePrivate(list, port, run = exec) {
  const commands = privateCommands(list);
  if (!commands.length) return list;
  await elevated(commands, needPort(port), run);
  const after = await networks(run);
  if (after.some(n => n.category === 'Public' && list.some(b => b.index === n.index))) throw new Error('The network was not changed. If Windows asked for permission, choose Yes.');
  return after;
}

/** Only the name-lookup rule (a restaurant that already allowed tablets before names existed). */
async function allowNames(port, run = exec) {
  const result = await elevated(addNames, needPort(port), run);
  if (!result.names) throw new Error('The firewall was not changed. If Windows asked for permission, choose Yes.');
  return result;
}

/** The network type of each connection: a "Public" network ignores the rule above. @returns [{ name, category, index }] */
async function networks(run = exec) {
  const r = await run('powershell', ['-NoProfile', '-Command', 'Get-NetConnectionProfile | Select-Object Name,NetworkCategory,InterfaceIndex | ConvertTo-Json -Compress']);
  if (r.code !== 0 || !r.stdout.trim()) return [];
  try {
    const data = JSON.parse(r.stdout);
    return (Array.isArray(data) ? data : [data]).map(n => ({ name: n.Name, category: ['Public', 'Private', 'DomainAuthenticated'][n.NetworkCategory] || String(n.NetworkCategory), index: n.InterfaceIndex }));
  } catch { return []; }
}

module.exports = { status, open, close, allowNames, makePrivate, networks, ruleName };
