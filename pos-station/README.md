# POS Station

A small Windows program for a restaurant's computer. It does two jobs, alone or together:

- **Prints.** It asks the POS server for waiting kitchen tickets (KOT) and bills and prints each one with no pop-up and no browser. It only
  connects **out** to the server, so the restaurant's router needs no set-up. It holds no menu, orders or bills.
- **Runs the POS on this computer** (a restaurant with no internet server). It carries the whole server and the screens, so the PC needs
  no Node.js, no git and no command line. It starts the server, restarts it after a crash, looks after the backups and shows tablets how to connect.

On first run it asks what the computer is for:

| Choice | The server runs | Printers |
|---|---|---|
| Run the POS here and print from here | on this PC | on this PC, connected by themselves (no code) |
| Run the POS here | on this PC | on another PC |
| Only print | on the internet or another PC | on this PC (the code steps below) |

A helper installed before this version has no mode saved and stays **Only print**, with its device key and printers untouched.

## Running the POS on this computer
Tabs: **Status** (start, stop, restart, the address and a QR code for tablets, health), **Network** (the firewall switch, the address,
a warning when the address changes), **Backups** (back up now, restore, a second place such as a USB drive or a OneDrive / Google Drive folder),
**Tools** (a "Check my setup" list, the port, a forgotten owner password, a zip for support), **Printers**.

- A first-time wizard asks for the restaurant, the owner, the port and a second backup place. There is **no email code** on this PC: the app makes the owner
  with the server's `create-owner` command, and a forgotten password is reset in Tools (`reset-owner-password`).
- The server gets its settings from the app (`src/server/env.js`): `DEPLOYMENT=local`, plain http, sign-ups closed, its data in `%ProgramData%\POS Station\data`
  (outside the program folder, so an update or uninstall never touches it), copies in `...\backups`.
- The owner's password and PIN go to the server tool on **stdin** (`--stdin`), never on a command line, where every program on the PC could read them.
- **Plain http:** the restaurant's network has no certificate, so the POS runs on http with `COOKIE_SECURE=false`. Sign-in cookies travel unencrypted on that network. Keep the restaurant's Wi-Fi password-protected, and do not expose the port to the internet.
- **The lock:** stopping the POS, restoring a backup, resetting the owner's password, changing the port, backup folder or mode, blocking tablets, and quitting all need an **admin PIN** of the restaurant (the server checks it with `verify-admin-pin`, the PIN again on stdin). A right PIN keeps them open for 5 minutes; five wrong ones lock the PIN box for 5 minutes. "Forgot the PIN?" asks Windows for an administrator's approval instead. Before the first restaurant exists nothing is locked. This stops staff walking up to the PC; it does not stop someone with full Windows administrator rights, who can read the data folder anyway.
- **Look:** the same design as the POS website (dark by default, a Dark/Light switch in the header that is remembered), with the Inter font kept inside the app (`src/ui/fonts`, SIL Open Font License). A screen is only redrawn when its data changed and never under a box being typed in (`lib/render.js`).
- It keeps Windows awake while it runs, starts with Windows and starts the POS by itself. After a power cut that needs Windows to sign in by itself too (Tools explains how).
- The tray dot is green (all good), amber (needs a look: a printer offline, an old backup, a blocked firewall, a changed address) or red (the server is down).
- Quitting asks first, because it stops the POS on every tablet. Closing the window keeps it running.
- "Restore" stops the server, takes a fresh copy of the present, puts the chosen copy back for each restaurant in it (`restore-copy`), and starts the server again. Photos come back only from the second place.
- Feature switches (such as `print.helper`) are still decided by the server's own plan. A local install has no licensing yet: whoever has the PC can change plans.

### The short name (`restaurant.local`) does not work everywhere
The POS answers to `http://restaurant.local` on the restaurant network (multicast DNS). iPhones, iPads, Macs and Windows PCs find it; many Android phones and tablets, older devices and guest Wi-Fi do not. Where it fails, use the address with numbers shown on the Status tab (and in its QR code), and reserve this PC's number in the router. If another PC on the network already answers to the same name, the Network tab says so and the app stays silent instead of fighting it. Both kinds of address are plain http, so browsers keep offline screens and push alerts switched off on tablets.

### Updating a restaurant that runs the POS on its own computer
The app updates itself; nobody installs anything by hand.

**One-time set-up (yours):** make a public GitHub repo that holds only installers (never source), install GitHub's `gh` program and sign in once (`gh auth login`). In `package.json` set `"releaseRepo": "<you>/<repo>"` and `"updateUrl": "https://github.com/<you>/<repo>/releases/latest/download"`. Both must be set before the first installers go out: the address is built into each installer.

**Each release:**
1. Raise `version` in `package.json` and run `npm run dist`.
2. Run `npm run release -- "What is new, in one sentence"`. It writes `dist/latest.json` (version, file name, size, sha256) and uploads it with the installer as a GitHub release (add `--dry` to only see what would be uploaded).

**At the restaurant:** each PC reads `<updateUrl>/latest.json` at start-up and every 6 hours. A newer version shows a bar at the top: **Update now** (admin PIN first). The app makes a safety backup, downloads the installer, checks its size and sha256 (a damaged file is never run), stops the POS, runs the installer quietly and opens the new version. If anything fails the old version carries on. Data is in `C:\ProgramData\POS Station`, which the installer never touches.

**Moving the files to another home later:** add `"moved": "https://new-address"` to `latest.json` and release once more. Each PC follows it once (only if the new address answers with a proper list), remembers it, and uses it from then on. If the remembered address stops answering, the built-in one is tried again.

Printers-only computers still take their update from the POS server, as before. The installer is not code-signed, so the sha256 protects against damage and mix-ups, not against someone who controls the update address: keep that repo under your control, and sign the installer when you have a certificate. The installer holds the backend as readable JavaScript, so a public repo makes it easy for anyone to read.

### Moving the restaurant to another computer
Tools, **Move to another computer**, **Make the file** (admin PIN): the POS stops for a minute, everything in `C:\ProgramData\POS Station\data` (accounts, every restaurant, photos) is zipped to the Desktop, and the POS starts again. On the new computer install POS Station, and on the first screen press **Use the file**. It checks the file, puts the data in place and starts the POS. A computer that already has a restaurant can also load a file (Tools, **Use a file from another computer**, PIN and a confirmation): its old data is put aside in `data.before-move-<time>`, never deleted. Printers and the Windows firewall are set up again on the new computer. Install the same or a newer POS Station there, never an older one.

## For a restaurant that prints only
1. In the POS: Admin → Restaurant → Kitchen Output → **Get a code for a helper**.
2. On the printer computer, install **the POS Station installer**, open it and choose **Only print**.
3. Type the server address and the code, then **Connect**.
4. For each kitchen, and for **Customer bills**, choose a printer: one installed in Windows, or a network printer by address (port 9100). Press **Test print**, then **Save**.

It starts with Windows and lives in the tray (green dot = connected). While a helper is connected for a kitchen, that kitchen's
screen stops printing by itself, so a ticket never prints twice.

## Customer bills
When a bill printer is connected, **Print Bill** (on the bill and on a reprint from History) first asks the waiter "Print this bill?" and
only then sends it. With no bill printer connected it opens the browser's print window as before. The helper opens the POS's own bill page
(`/helper-print/<id>`, signed in with the helper's device key) in a hidden window, laid out as paper, so a bill looks exactly as it does
on screen: style, logo, QR and Malayalam. The paper width comes from the bill style. A network bill printer can also open the cash drawer.

## How it prints
- **Windows printer:** the ticket page is printed silently on a roll as wide as the paper (58 or 80 mm). The printer's driver cuts and feeds.
- **Network printer:** the ticket is drawn as a picture and sent as ESC/POS raster (`GS v 0`), with a cut command and an optional cash-drawer pulse.
  A picture means every font and Malayalam print the same on every printer.
- The ticket page comes from the server (`backend/src/services/print/ticket-html.js`). Keep it in step with the kitchen screen's preview
  (`frontend/src/features/kitchen/print/KotTicket.tsx`, `frontend/src/styles/kot.css`).

## Where things are
- `src/main.js` only starts things. `src/app/` is the main process (one shared state in `ctx.js`; `ipc/` answers the window). `src/server/` runs and looks after the POS server (`machine/` holds the Windows-specific parts: firewall, address, backups, paths, support zip). `src/core/` is printing (API client, poller, ESC/POS). `src/ui/` is the window: `css/` (tokens, components, screens), `lib/` (shared buttons, fields, switch, dialog, redraw), `printers/` and `station/` (the screens), `tabs.js` (which screen shows).
- Files stay under about 150 lines and folders under 8 files, like the frontend.

## Develop
```
npm install
npm test          # core: API client, poller, ESC/POS encoder, settings (node:test, no hardware)
npm start         # runs the helper (set-up window + tray)
npm run smoke     # draws a ticket (with Malayalam) and sends it to a pretend network printer on this computer
npx electron scripts/smoke-bill.js info.json <folder>   # the same for bills, against a running POS (see the file for what info.json holds)
npm run dist      # stages the server (build-server/), then builds dist/POS-Station-Setup-<version>.exe (NSIS)
npm run smoke-station -- <folder> [--exe <path>]   # runs the real app through set-up, a crash, backup and restore, and saves pictures
```
`npx electron scripts/smoke-ui.js <folder> [--joined]` saves a picture of the set-up window with made-up data.
`npm run smoke` and the UI script write their results to files because a Windows app has no console.

## Release notes
- The installer is **not code-signed**. Windows shows "Windows protected your PC" (More info → Run anyway). A code-signing certificate
  removes that; then remove `signAndEditExecutable: false` from `package.json` and set `CSC_LINK` / `CSC_KEY_PASSWORD` when building.
  (That setting is off because electron-builder's signing tools need symbolic-link rights that a normal Windows account lacks.)
- The app has the default Electron icon. Put a `build/icon.ico` (256 px) in place to change it.
- The device key is kept encrypted with Windows (`safeStorage`) in the user's profile. Remove the computer in Admin → Devices to cut it off.
- Logs: `%APPDATA%/POS Print Helper/helper.log` (the folder keeps its old name so an update finds the saved key) and, for the server, `%ProgramData%/POS Station/logs/server.log`.
- Not built yet: auto-update, macOS/Linux.

## Releasing a new version
1. Raise `version` in `package.json` (for example 2.0.0 to 2.1.0) and run `npm run dist` (it needs the same Node.js the backend is tested with: the installer carries a copy of it).
2. Copy `dist/POS-Station-Setup-<version>.exe` to the server's helper folder: `HELPER_DIR` (default `<DATA_DIR>/helper`). Keep the "Setup x.y.z.exe" name.
3. The admin's **Download the helper** button serves the newest file there, and every helper that is already installed shows an **Update now** banner (it checks at start and every 6 hours).
4. The installer holds no secret. A helper does nothing until a restaurant's admin makes a code for it, and that needs the root feature `print.helper`. Switching the feature off stops every helper of that restaurant (it keeps checking slowly and resumes by itself when switched back on).
