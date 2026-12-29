/** How to print without the browser's print window: the screen next to the printer needs Chrome started with one extra switch. */
export default function PrintHelp() {
  return (
    <details className="mt-2 text-[11px] text-zinc-500">
      <summary className="cursor-pointer hover:text-zinc-300">How to print without a pop-up window</summary>
      <ol className="list-decimal pl-5 mt-2 space-y-1.5 leading-snug">
        <li>On the computer next to the printer, open Windows Settings, then Printers &amp; scanners. Turn off &quot;Let Windows manage my default printer&quot;, choose the ticket printer and press Set as default.</li>
        <li>In the printer's Printing preferences set the paper size to your roll (58 mm or 80 mm) and the margins to none.</li>
        <li>Right-click the desktop, New, Shortcut. For the location type: <span className="font-mono text-zinc-300">&quot;C:\Program Files\Google\Chrome\Application\chrome.exe&quot; --kiosk-printing --user-data-dir=&quot;C:\kitchen-chrome&quot; --app=https://YOUR-POS-ADDRESS</span></li>
        <li>Always open this screen from that shortcut (close other windows of it first). Log in as the kitchen, open Kitchen and switch printing on here.</li>
      </ol>
    </details>
  );
}
