'use strict';
/* The Network tab: letting tablets and phones in, the address, and what to do when the address changes. */

/** Moves the POS to another port (80 = an address with no number at the end). If port 80 is taken by another program it goes back to 4000 and says so. */
async function usePort(port, s) {
  await window.station.configure({ port, copyDir: s.copyDir, wait: true });
  let now = (await window.station.info()).snapshot;
  for (let i = 0; i < 60 && now.port === port && now.server.state !== 'running' && now.server.state !== 'blocked'; i += 1) { await new Promise(r => setTimeout(r, 500)); now = (await window.station.info()).snapshot; }
  if (now.port !== port || now.server.state !== 'running') {   // another program holds port 80: the app has already moved to a free port
    const why = now.notice; await window.station.clearNotice();
    throw new Error(why || 'Another program is using that port, so the POS stays on its old one.');
  }
  if (s.firewall.open) await window.station.firewall(true);   // the Windows rule is for one port: make it for the new one
  toast(port === 80 ? 'The address no longer needs a number at the end' : 'The POS is back on port 4000');
}

function nameCard(s) {
  const name = input({ value: s.name, maxLength: 30, placeholder: 'restaurant' });
  const save = btn('Save name', { kind: 'brand', run: () => window.station.setName(name.value), done: 'Name saved' });
  const noPort = switchControl({ on: s.port === 80, label: 'Leave the port number out', change: (on) => usePort(on ? 80 : 4000, s) });
  return card('An easy address to type',
    el('p', { className: 'muted', textContent: 'Tablets and phones can open the POS with a short name instead of numbers that can change. The name always finds this computer, even if the router gives it a new number.' }),
    el('div', { className: 'name-row' }, field('Address name', name, { hint: 'Letters, numbers and dashes. Leave empty to switch it off.' }), save),
    ...(s.nameUrl ? [el('div', { className: 'big', textContent: s.nameUrl })] : []),
    ...(s.nameState === 'taken' ? [alertBox('warn', `Another computer on this network (${s.nameRival}) already uses the name "${s.name}". Choose a different name, for example one with the restaurant's name.`)] : []),
    ...(s.nameState === 'error' ? [alertBox('warn', 'The name could not be started here (another program is using the name service). Use the address with numbers.')] : []),
    ...(s.name && !s.firewall.names ? [alertBox('warn', 'Windows is blocking name lookups. Press "Save name" to allow them.')] : []),
    switchRow('Leave the port number out', s.port === 80 ? 'The address is just the name, with nothing after it.' : `Now the address ends in :${s.port}. Port 80 removes that.`, noPort),
    el('p', { className: 'hint', textContent: 'A name ending in .local does not work on every device. iPhones, iPads, Macs and Windows PCs find it; many Android phones and tablets, older devices and guest Wi-Fi cannot. If it does not open, use the address with numbers (on the Status tab) and ask whoever set up your router to always give this computer the same number (an "address reservation").' }),
    el('p', { className: 'hint', textContent: 'Both kinds of address are plain http, because the POS is on your own network. Browsers allow a few extras only on https, so tablets will not keep an offline copy of the screens or receive push alerts here. Everything else works.' }));
}

function renderNetwork() {
  const s = snap;
  if (!s) return;
  draw($('tab-network'), s, () => {
    const publicNets = (s.networks || []).filter(n => n.category === 'Public');
    const allow = switchControl({ on: s.firewall.open, label: 'Allow tablets and phones', change: async (on) => { await window.station.firewall(on); toast(on ? 'Tablets and phones can open the POS' : 'Tablets and phones are blocked'); } });
    return [
      card('Tablets and phones',
        switchRow('Allow tablets and phones', s.firewall.open ? 'Devices on your restaurant network can open the POS.' : 'Windows is blocking other devices from opening the POS.', allow),
        ...(publicNets.length ? [el('div', { className: 'alert bad' }, el('span', { className: 'grow', textContent: `"${publicNets[0].name}" is set to Public in Windows, so tablets and phones are blocked on it. A restaurant's own Wi-Fi should be Private.` }),
          btn('Make it Private', { kind: 'brand', small: true, run: () => window.station.makePrivate(), done: 'The Wi-Fi is now Private' }))] : []),
        el('p', { className: 'hint', textContent: 'Windows asks for permission when you change this. If the Wi-Fi is set to Public, it is changed to Private at the same time. The POS is only opened to your own network, never to public Wi-Fi.' })),
      nameCard(s),
      card('This computer\'s address',
        ...(s.addresses.length ? s.addresses.map(a => row(a.name, a.address)) : [alertBox('bad', 'No network address found.')]),
        row('Port', String(s.port)), row('Address for tablets', s.url || 'none')),
      card('Keep the address from changing',
        el('p', { className: 'muted', textContent: 'The router can give this computer a different address after a restart, and then tablets stop finding the POS. Ask whoever set up the router to reserve this computer\'s address:' }),
        el('ol', { className: 'steps-list' }, el('li', { textContent: 'Open the router\'s settings page (often 192.168.1.1).' }), el('li', { textContent: 'Find "DHCP reservation" or "Address reservation".' }),
          el('li', { textContent: `Reserve ${s.addresses[0] ? s.addresses[0].address : 'this address'} for this computer.` }))),
    ];
  });
}

/** The bar at the top when the address is no longer the one tablets were using. */
function renderAddressBanner() {
  const bar = $('addressBanner'); const c = snap && snap.addressChange;
  bar.hidden = !c;
  if (!c) return;
  draw(bar, c, () => [el('span', { textContent: `This computer's address changed from ${c.from} to ${c.to}. Tablets and phones that used the old address need the new one.` }),
    btn('OK, I will update them', { small: true, run: () => window.station.acceptAddress() })]);
}

/** What the app did by itself that the owner should know (for example moving to another port). */
function renderNotice() {
  const bar = $('noticeBanner'); const text = snap && snap.notice;
  bar.hidden = !text;
  if (text) draw(bar, text, () => [el('span', { textContent: text }), btn('OK', { small: true, run: () => window.station.clearNotice() })]);
}
