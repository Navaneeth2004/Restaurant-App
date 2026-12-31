import Modal from 'components/ui/base/Modal';
import { popupFor } from 'lib/notifications/notifications';
import { useAuth } from 'state/auth/useAuth';
import { useNotifications } from 'state/notifications/useNotifications';

/** The first time an admin opens the app, a pop-up notice (for example the welcome message) fills the screen until it is read. */
export default function WelcomePopup() {
  const { user } = useAuth();
  const { items, sender, markRead } = useNotifications();
  const item = popupFor(items, user?.role === 'admin');
  if (!item) return null;
  // Text starts at the top and the button stays at the bottom, so a phone never shows a lone block floating in the middle.
  return (
    <Modal title={item.title} className="max-w-md" sheet z={75}>
      <div className="min-h-full flex flex-col pt-6 sm:pt-0 pb-[env(safe-area-inset-bottom)]">
        <p className="text-brand-400 text-[10px] font-bold uppercase tracking-widest mb-2">From {sender}</p>
        <h3 className="font-bold text-white text-xl mb-3 break-words">{item.title}</h3>
        <p className="flex-1 text-zinc-300 text-sm leading-relaxed whitespace-pre-wrap break-words">{item.body}</p>
        <button type="button" className="btn btn-brand w-full mt-6 py-3" onClick={() => { void markRead([item.id]); }}>Got it</button>
      </div>
    </Modal>
  );
}
