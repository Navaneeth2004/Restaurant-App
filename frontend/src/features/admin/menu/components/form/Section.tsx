import type { ReactNode } from 'react';

interface Props { title: string; hint?: string; action?: ReactNode; children: ReactNode }

/** One titled card of the item form. */
export default function Section({ title, hint, action, children }: Props) {
  return (
    <section className="rounded-xl border border-surface-border p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="text-[11px] font-bold uppercase tracking-widest text-zinc-300">{title}</h4>
          {hint && <p className="text-zinc-500 text-xs mt-0.5 leading-relaxed">{hint}</p>}
        </div>
        {action}
      </div>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}
