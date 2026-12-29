import { ReactNode } from 'react';

interface Props { title: string; sub?: string; right?: ReactNode; children: ReactNode }

/** A card with a title: the frame of every analytics panel. */
export default function Panel({ title, sub, right, children }: Props) {
  return (
    <section className="rounded-xl border border-surface-border bg-surface-card p-4 sm:p-5 min-w-0">
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="min-w-0"><h3 className="font-bold text-white text-sm">{title}</h3>{sub && <p className="text-zinc-500 text-xs mt-0.5">{sub}</p>}</div>
        {right && <div className="flex-shrink-0 text-right">{right}</div>}
      </div>
      {children}
    </section>
  );
}

export const Empty = ({ text }: { text: string }) => <p className="text-zinc-600 text-xs py-4 text-center">{text}</p>;
