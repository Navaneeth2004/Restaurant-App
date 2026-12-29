import { useCallback } from 'react';
import { recipeConfig, setRecipeConfig } from 'api/restaurant/recipes.api';
import ErrorNotice from 'components/ui/feedback/ErrorNotice';
import PageSpinner from 'components/ui/feedback/PageSpinner';
import { useAsync } from 'hooks/async/useAsync';
import { useToastAction } from 'hooks/async/useToastAction';
import type { RecipeConfig } from 'types/restaurant/recipes';
import RecipeBoard from './RecipeBoard';
import RecipesIntro from './RecipesIntro';

/** Recipes are optional: until the owner switches them on, this tab only explains them. */
export default function RecipesPanel() {
  const load = useCallback((s: AbortSignal) => recipeConfig(s), []);
  const cfg = useAsync(load);
  const { busy, run } = useToastAction();
  const change = async (c: Partial<Pick<RecipeConfig, 'enabled' | 'auto_soldout'>>, success: string): Promise<void> => {
    if (await run(() => setRecipeConfig(c), { success, failure: 'Could not save the change' })) cfg.reload();
  };
  if (cfg.loading && !cfg.data) return <PageSpinner />;
  if (!cfg.data) return <ErrorNotice error={cfg.error} onRetry={cfg.reload} fallback="Could not load recipes" />;
  return (
    <div className="space-y-4 max-w-4xl mx-auto">
      {cfg.data.enabled
        ? <RecipeBoard config={cfg.data} busy={busy} onChange={change} />
        : <RecipesIntro busy={busy} onTurnOn={() => { void change({ enabled: true }, 'Recipes are on'); }} />}
    </div>
  );
}
