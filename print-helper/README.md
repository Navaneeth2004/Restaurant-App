# POS Print Helper

A small Windows program for the computer next to the kitchen printers. It asks the POS server for waiting kitchen tickets (KOT),
prints each one with no pop-up and no browser, and reports it printed or failed. It only connects **out** to the server, so the
restaurant's router needs no set-up. It holds no menu, orders or bills.

## For a restaurant
1. In the POS: Admin → Restaurant → Kitchen Output → **Get a code for a helper**.
2. On the printer computer, install **POS Print Helper Setup.exe** and open it.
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

## Develop
```
npm install
npm test          # core: API client, poller, ESC/POS encoder, settings (node:test, no hardware)
npm start         # runs the helper (set-up window + tray)
npm run smoke     # draws a ticket (with Malayalam) and sends it to a pretend network printer on this computer
npx electron scripts/smoke-bill.js info.json <folder>   # the same for bills, against a running POS (see the file for what info.json holds)
npm run dist      # builds dist/POS Print Helper Setup <version>.exe (NSIS)
```
`npx electron scripts/smoke-ui.js <folder> [--joined]` saves a picture of the set-up window with made-up data.
`npm run smoke` and the UI script write their results to files because a Windows app has no console.

## Release notes
- The installer is **not code-signed**. Windows shows "Windows protected your PC" (More info → Run anyway). A code-signing certificate
  removes that; then remove `signAndEditExecutable: false` from `package.json` and set `CSC_LINK` / `CSC_KEY_PASSWORD` when building.
  (That setting is off because electron-builder's signing tools need symbolic-link rights that a normal Windows account lacks.)
- The app has the default Electron icon. Put a `build/icon.ico` (256 px) in place to change it.
- The device key is kept encrypted with Windows (`safeStorage`) in the user's profile. Remove the computer in Admin → Devices to cut it off.
- Logs: `%APPDATA%/POS Print Helper/helper.log`.
- Not built yet: auto-update, macOS/Linux.

## Releasing a new version
1. Raise `version` in `package.json` (for example 1.1.0 to 1.2.0) and run `npm run dist`.
2. Copy `dist/POS Print Helper Setup <version>.exe` to the server's helper folder: `HELPER_DIR` (default `<DATA_DIR>/helper`). Keep the "Setup x.y.z.exe" name.
3. The admin's **Download the helper** button serves the newest file there, and every helper that is already installed shows an **Update now** banner (it checks at start and every 6 hours).
4. The installer holds no secret. A helper does nothing until a restaurant's admin makes a code for it, and that needs the root feature `print.helper`. Switching the feature off stops every helper of that restaurant (it keeps checking slowly and resumes by itself when switched back on).
