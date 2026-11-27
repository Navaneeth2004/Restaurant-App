import { Section } from '../../ui/Layout';
import ExportCard from './ExportCard';
import ImportCard from './ImportCard';

const STEPS = [
  'Export with “Every restaurant’s data” ticked, and a passphrase.',
  'Set up the new server, then create your root login there (scripts/admin.js create-root).',
  'Open this tab on the new server and import the file.',
  'Staff devices must link again with a pairing code or the owner login; table QR codes keep working.',
];

/** Root console → Export: a full copy of the platform you can keep, or move to another server. Centred, wider than the other tabs. */
export default function TransferTab() {
  return (
    <div className="space-y-4 w-full max-w-4xl mx-auto">
      <div>
        <h2 className="text-white font-bold text-sm">Export and import</h2>
        <p className="text-zinc-500 text-xs mt-0.5 leading-relaxed">Keep a copy of everything, or move to a new server without typing it all again. Both need your root password.</p>
      </div>
      <ExportCard />
      <ImportCard />
      <Section title="Moving to a new server">
        <ol className="list-decimal list-inside text-zinc-400 text-xs space-y-1 leading-relaxed">{STEPS.map(s => <li key={s}>{s}</li>)}</ol>
      </Section>
    </div>
  );
}
