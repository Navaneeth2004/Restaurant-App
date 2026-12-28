import type { ReactNode } from 'react';
import SectionCard from 'components/ui/base/SectionCard';

type Key = 'upi_id' | 'upi_name' | 'review_url' | 'social_handles' | 'offer_text' | 'offer_days' | 'fssai';
interface Props { form: Record<Key, string>; set: (key: Key, value: string) => void }

const Row = ({ label, id, hint, children }: { label: string; id: string; hint: string; children: ReactNode }) => (
  <div>
    <label className="label" htmlFor={id}>{label}</label>
    {children}
    <p className="text-zinc-700 text-[10px] mt-1">{hint}</p>
  </div>
);

/** What the bill style's QR, social, offer and business blocks print. The design is the style's; these are this restaurant's own details. */
export default function BillDetailsSection({ form, set }: Props) {
  return (
    <SectionCard title="Bill Details" badge="Optional"
      desc="Printed on your bills by bill styles that have a payment QR, review QR, social, offer or business block. Anything you leave empty is simply not printed.">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Row label="UPI ID" id="bd-upi" hint="Customers scan the bill's QR to pay this ID. The QR carries the bill total.">
          <input id="bd-upi" className="input font-mono" placeholder="yourname@bank" maxLength={100} value={form.upi_id} onChange={e => set('upi_id', e.target.value)} /></Row>
        <Row label="UPI payee name" id="bd-upi-name" hint="The name the customer sees in their UPI app">
          <input id="bd-upi-name" className="input" placeholder="Your restaurant" maxLength={40} value={form.upi_name} onChange={e => set('upi_name', e.target.value)} /></Row>
        <Row label="Google review link" id="bd-review" hint="A full https:// link; it is printed as a QR code">
          <input id="bd-review" className="input" type="url" placeholder="https://g.page/r/…/review" maxLength={300} value={form.review_url} onChange={e => set('review_url', e.target.value)} /></Row>
        <Row label="FSSAI licence number" id="bd-fssai" hint="14 digits">
          <input id="bd-fssai" className="input font-mono" inputMode="numeric" maxLength={14} value={form.fssai} onChange={e => set('fssai', e.target.value.replace(/\D/g, ''))} /></Row>
        <Row label="Social handles" id="bd-social" hint="One per line, up to 4 (for example @yourrestaurant)">
          <textarea id="bd-social" className="input resize-none" rows={3} maxLength={200} value={form.social_handles} onChange={e => set('social_handles', e.target.value)} /></Row>
        <div className="space-y-3">
          <Row label="Next-visit offer" id="bd-offer" hint="For example: 10% off your next visit">
            <input id="bd-offer" className="input" maxLength={120} value={form.offer_text} onChange={e => set('offer_text', e.target.value)} /></Row>
          <Row label="Offer valid for (days)" id="bd-offer-days" hint="Leave empty for no expiry date">
            <input id="bd-offer-days" className="input font-mono" inputMode="numeric" maxLength={3} value={form.offer_days} onChange={e => set('offer_days', e.target.value.replace(/\D/g, ''))} /></Row>
        </div>
      </div>
    </SectionCard>
  );
}
