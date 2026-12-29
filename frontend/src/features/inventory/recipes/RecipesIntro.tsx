import Spinner from 'components/ui/feedback/Spinner';

/** What recipes are, said plainly, and the one button that turns them on. Nothing changes until it is pressed. */
export default function RecipesIntro({ busy, onTurnOn }: { busy: boolean; onTurnOn: () => void }) {
  return (
    <section className="rounded-xl border border-surface-border bg-surface-card p-5 sm:p-6">
      <h2 className="font-bold text-white text-base">Recipes (optional)</h2>
      <p className="text-zinc-400 text-sm mt-2">A recipe says what one portion of a dish uses, for example 200 g chicken and 30 ml oil. With recipes the app can:</p>
      <ul className="mt-3 space-y-1.5 text-sm text-zinc-300 list-disc pl-5">
        <li>show what each dish costs you and what you earn on it</li>
        <li>take ingredients off your stock by itself when an order is sent, and give them back if it is cancelled</li>
        <li>show your food cost, and where a stock count found less than the sales explain</li>
      </ul>
      <p className="text-zinc-500 text-xs mt-4">You do not need recipes for everything. A dish without a recipe is left alone, and so are dishes you count by portions (like Alfaham). Start with your five best sellers. Recipes never stop an order, even when stock is low.</p>
      <button type="button" className="btn btn-brand mt-5" onClick={onTurnOn} disabled={busy}>{busy ? <Spinner /> : 'Turn on recipes'}</button>
    </section>
  );
}
