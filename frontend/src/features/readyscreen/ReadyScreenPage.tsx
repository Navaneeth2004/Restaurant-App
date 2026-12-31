import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useReadyBoard } from './useReadyBoard';

function Column({ title, tone, ids }: { title: string; tone: string; ids: string[] }) {
  return (
    <section aria-label={title} className="flex-1 min-w-0 flex flex-col">
      <h2 className={`text-center text-2xl sm:text-4xl font-extrabold uppercase tracking-wider py-4 ${tone}`}>{title}</h2>
      <ul className="flex-1 flex flex-wrap content-start justify-center gap-4 p-4">
        {ids.map(id => <li key={id} className="font-mono font-extrabold text-5xl sm:text-7xl text-white bg-white/10 rounded-2xl px-6 py-3">{id}</li>)}
      </ul>
    </section>
  );
}

/** /ready/:token: a TV or tablet facing the customers. Public, no login. Parcel tokens move from Preparing to Ready. */
export default function ReadyScreenPage() {
  const { token = '' } = useParams();
  const [sound, setSound] = useState(false);
  const { board, invalid, offline } = useReadyBoard(token, sound);

  if (invalid) return <div className="h-[100dvh] flex items-center justify-center bg-surface text-zinc-300 text-xl p-6 text-center">This screen link is not valid. Ask the restaurant for the current one.</div>;
  return (
    <div className="h-[100dvh] flex flex-col bg-surface text-white overflow-hidden">
      <header className="flex items-center justify-between px-5 py-3 border-b border-surface-border">
        <p className="font-bold text-lg truncate">{board?.restaurant_name ?? 'Order status'}</p>
        <div className="flex items-center gap-3">
          {offline && <span className="text-xs text-amber-300">Reconnecting…</span>}
          <button type="button" onClick={() => setSound(s => !s)} aria-pressed={sound} className="btn btn-sm">{sound ? 'Sound on' : 'Turn on sound'}</button>
        </div>
      </header>
      <main className="flex-1 flex divide-x divide-surface-border min-h-0 overflow-y-auto">
        <Column title="Preparing" tone="text-amber-300" ids={board?.preparing ?? []} />
        <Column title="Ready" tone="text-emerald-400" ids={board?.ready ?? []} />
      </main>
    </div>
  );
}
