import { FormEvent, useState } from 'react';
import Modal from 'components/ui/base/Modal';
import Spinner from 'components/ui/feedback/Spinner';
import PillTabs from 'components/layout/PillTabs';
import BillPreview from 'features/billing/components/BillPreview';
import { addBlock, duplicateBlock, removeBlock, replaceBlock } from 'lib/billing/bill-blocks';
import type { BillBlock, BillStyleSpec, BlockType } from 'types/core/bill-style';
import type { BillStyleInput } from 'types/office/bill-styles';
import { Field } from '../../ui/Layout';
import { StyleForm, styleProblem, toStyleInput } from '../hooks/style-form';
import BlockList from './BlockList';
import BlockProps from './BlockProps';
import PageProps from './PageProps';
import ThermalTips from './ThermalTips';
import { Check } from './props/controls';

interface Props { title: string; initial: StyleForm; busy: boolean; onSave: (input: BillStyleInput) => void; onClose: () => void }
const TABS = [{ key: 'block', label: 'Selected block' }, { key: 'page', label: 'Whole bill' }];
const VIEWS = [{ key: 'thermal', label: 'Thermal paper' }, { key: 'screen', label: 'Screen' }];

/** Design a bill: blocks on the left, the selected block's settings in the middle, a live sample bill on the right. */
export default function StyleEditor({ title, initial, busy, onSave, onClose }: Props) {
  const [form, setForm] = useState<StyleForm>(initial);
  const [selected, setSelected] = useState<string | null>(initial.spec.blocks[0]?.id ?? null);
  const [tab, setTab] = useState('block');
  const [view, setView] = useState('thermal');
  const [shown, setShown] = useState(false);
  const problem = styleProblem(form);
  const spec = form.spec;
  const block = spec.blocks.find(b => b.id === selected) ?? null;
  const set = (patch: Partial<StyleForm>): void => setForm(f => ({ ...f, ...patch }));
  const setSpec = (next: BillStyleSpec): void => set({ spec: next });

  const add = (type: BlockType): void => { const next = addBlock(spec, type); setSpec(next); setSelected(next.blocks[next.blocks.length - 1].id); setTab('block'); };
  const submit = (e: FormEvent): void => { e.preventDefault(); setShown(true); if (!problem) onSave(toStyleInput(form)); };

  return (
    <Modal title={title} className="max-w-6xl" sheet showClose onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <h3 className="font-bold text-white text-base pr-10">{title}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-[1fr,8rem,1fr] gap-3">
          <Field label="Name" htmlFor="bs-name"><input id="bs-name" className="input" maxLength={60} value={form.name} onChange={e => set({ name: e.target.value })} autoFocus /></Field>
          <Field label="Price (0 = free)" htmlFor="bs-price"><input id="bs-price" className="input font-mono" type="number" min={0} value={form.price} onChange={e => set({ price: e.target.value })} /></Field>
          <Field label="Description" htmlFor="bs-desc"><input id="bs-desc" className="input" maxLength={300} value={form.description} onChange={e => set({ description: e.target.value })} /></Field>
        </div>
        <Check label="Published (restaurants can see it)" value={form.published} onChange={published => set({ published })} />
        <div className="grid grid-cols-1 lg:grid-cols-[15rem,minmax(0,1fr),19rem] gap-5 items-start">
          <BlockList blocks={spec.blocks} selected={selected} has={type => spec.blocks.some(b => b.type === type)} onSelect={id => { setSelected(id); setTab('block'); }}
            onReorder={next => setSpec({ ...spec, blocks: next })} onAdd={add} onCopy={id => setSpec(duplicateBlock(spec, id))}
            onRemove={id => { setSpec(removeBlock(spec, id)); if (selected === id) setSelected(null); }} />
          <div className="rounded-xl border border-surface-border bg-surface-card p-4 space-y-4 min-w-0">
            <PillTabs tabs={TABS} active={tab} onSelect={setTab} label="Settings" />
            {tab === 'page' || !block
              ? (tab === 'page' ? <PageProps spec={spec} onChange={setSpec} /> : <p className="text-zinc-500 text-xs">Select a block on the left to change it, or add one.</p>)
              : <BlockProps block={block} onChange={(b: BillBlock) => setSpec(replaceBlock(spec, b))} />}
          </div>
          <div className="lg:sticky lg:top-2 space-y-2">
            <PillTabs tabs={VIEWS} active={view} onSelect={setView} label="Preview" />
            <div className="lg:max-h-[calc(100dvh-14rem)] overflow-y-auto rounded-xl [&_.bill-sheet]:max-h-none" tabIndex={0} aria-label="Preview of the bill, scrollable">
              <BillPreview spec={spec} id="draft" mode={view === 'thermal' ? 'thermal' : 'screen'} scrollable />
            </div>
            <ThermalTips spec={spec} />
          </div>
        </div>
        {shown && problem && <p role="alert" className="px-3 py-2.5 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-xs">{problem}</p>}
        <div className="flex gap-2">
          <button type="button" className="btn flex-1" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn btn-brand flex-1" disabled={busy}>{busy ? <><Spinner />Saving…</> : 'Save style'}</button>
        </div>
      </form>
    </Modal>
  );
}