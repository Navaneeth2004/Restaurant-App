import { ReactNode, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

interface Props {
  title: string;
  children: ReactNode;
  /** Escape key and the backdrop call this. Omit to make the dialog non-dismissible except via its own buttons. */
  onClose?: () => void;
  /** Backdrop clicks never close by default: half-typed forms must not be lost. */
  closeOnBackdrop?: boolean;
  className?: string;
  /** false = no inner padding (for sheets that draw their own edges, like the bill). */
  padded?: boolean;
  z?: number;
  /** Full screen on phones, a normal scrolling dialog from the `sm` breakpoint up. */
  sheet?: boolean;
  /** A visible X (needs onClose), for phones where there is no Escape key. */
  showClose?: boolean;
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function Modal({ title, children, onClose, closeOnBackdrop = false, className = 'max-w-sm', padded = true, z = 50, sheet = false, showClose = false }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const node = box.current;
    const items = (): HTMLElement[] => (node ? Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE)) : []);
    if (node && !node.contains(document.activeElement)) (items()[0] ?? node).focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && closeRef.current) { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const f = items();
      if (f.length === 0) { e.preventDefault(); return; }
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); previous?.focus?.({ preventScroll: true }); };
  }, []);

  // dvh, not vh: on tablets and phones vh includes the browser bar, which pushes the dialog's bottom off screen.
  const scroll = padded ? 'max-h-[calc(100dvh-2rem)] overflow-y-auto' : '';
  const shape = sheet ? 'h-[100dvh] sm:h-auto sm:max-h-[90dvh] overflow-y-auto sm:rounded-xl sm:border' : `${scroll} rounded-xl border`;
  // Drawn under <body>, never inside the screen that opened it: inside a `space-y-*` / `divide-*` list the invisible wrapper would
  // push its siblings down by the gap, so the whole screen shifted while a dialog was open.
  return createPortal(
    <div
      className={`fixed inset-0 bg-black/70 flex items-center justify-center ${sheet ? 'p-0 sm:p-4' : 'p-4'}`}
      style={{ zIndex: z }}
      onMouseDown={e => { if (closeOnBackdrop && e.target === e.currentTarget) onClose?.(); }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={`${shape} border-surface-border bg-surface-card ${padded ? 'p-5' : ''} w-full ${className} animate-slide-up shadow-2xl outline-none`}
      >
        {showClose && onClose && (
          <div className="sticky top-0 z-10 h-0 flex justify-end">
            <button type="button" aria-label="Close" onClick={onClose}
              className="w-8 h-8 -mt-1 -mr-1 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white bg-surface-raised border border-surface-border">
              <Icon name="x" strokeWidth={2.5} />
            </button>
          </div>
        )}
        {children}
      </div>
    </div>,
    document.body,
  );
}