import Icon from 'components/ui/base/Icon';

interface Props { preview: string | null; hasNew: boolean; hasSaved: boolean; onPick: (f: File | undefined) => void; onDiscard: () => void }

/** The item's photo: click or drop a file. A saved photo can only be replaced, never removed (the server has no way to remove one). */
export default function PhotoField({ preview, hasNew, hasSaved, onPick, onDiscard }: Props) {
  const open = (): void => document.getElementById('mi-file')?.click();
  return (
    <>
      <div className="relative border-2 border-dashed border-surface-border rounded-xl overflow-hidden cursor-pointer hover:border-brand-500/60 transition-colors" role="button" tabIndex={0}
        onClick={open} onKeyDown={e => { if (e.key === 'Enter') open(); }} onDrop={e => { e.preventDefault(); onPick(e.dataTransfer.files[0]); }} onDragOver={e => e.preventDefault()}>
        {preview ? <img src={preview} alt="Preview" className="w-full h-44 object-cover" /> : (
          <div className="flex flex-col items-center justify-center gap-2 py-10">
            <Icon name="image" className="w-8 h-8 text-zinc-600" strokeWidth={1.5} /><p className="text-zinc-400 text-xs">Click or drag to upload</p><p className="text-zinc-600 text-[10px]">JPG, PNG up to 5MB</p>
          </div>)}
      </div>
      <input id="mi-file" type="file" accept="image/*" className="hidden" onChange={e => onPick(e.target.files?.[0])} />
      {hasNew && <button type="button" className="btn btn-sm w-full text-xs" onClick={onDiscard}>Discard new photo</button>}
      {!hasNew && hasSaved && <p className="text-zinc-500 text-[11px]">Pick a new photo to replace this one. A saved photo cannot be removed, only replaced.</p>}
    </>
  );
}
