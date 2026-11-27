import { useState } from 'react';
import Toggle from 'components/ui/base/Toggle';
import type { FeatureDef, FeatureSwitch } from 'types/office/root';

interface Props {
  feature: FeatureDef; current: FeatureSwitch | undefined; busy: boolean;
  onSet: (feature: string, off: boolean, message: string, notify: boolean) => Promise<boolean>;
}

/** One feature's global switch: name and switch on top, then (stacked, so it fits a phone) the message and the notify tick. */
export default function SwitchRow({ feature, current, busy, onSet }: Props) {
  const [message, setMessage] = useState('');
  const [notify, setNotify] = useState(true);
  const off = current !== undefined;
  const flip = (): void => {
    if (busy) return;
    void onSet(feature.key, !off, message, notify).then(ok => { if (ok) setMessage(''); });
  };
  return (
    <li className="px-4 py-3 space-y-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className={`text-sm ${off ? 'text-red-400 font-semibold' : 'text-zinc-200'}`}>{feature.label}</p>
          <p className="font-mono text-[10px] text-zinc-600 truncate">{feature.key}</p>
        </div>
        <Toggle enabled={!off} label={`${feature.label} for every restaurant`} onChange={flip} />
      </div>
      {current ? (
        <p className="text-red-400/80 text-xs">{current.message ? `Message: ${current.message}` : 'Off for everyone (default message).'}</p>
      ) : (
        <input aria-label={`Message for ${feature.label}`} className="input w-full py-1.5 text-xs" maxLength={200} placeholder="Message restaurants see when it is off (optional)" value={message} onChange={e => setMessage(e.target.value)} />
      )}
      <label className="flex items-center gap-2 text-[11px] text-zinc-400">
        <input type="checkbox" className="w-4 h-4" style={{ accentColor: 'var(--brand,#f97316)' }} checked={notify} onChange={e => setNotify(e.target.checked)} />Notify restaurants
      </label>
    </li>
  );
}
