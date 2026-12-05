'use strict';
/**
 * May a restaurant use a style? A rule for the restaurant beats a rule for its subscription; a rule for one style beats a
 * rule for every style ('*'). With no rule: free when the style costs nothing, otherwise locked (visible, to be unlocked).
 *   free    usable      locked  shown with its price, not usable      hidden  not shown at all
 */
const repo = require('../../repositories/central/bill-styles.repo');

/** @returns a function style -> 'free' | 'locked' | 'hidden' for this restaurant */
function stateFinder(restaurant) {
  const rest = `rest:${restaurant.id}`;
  const plan = `plan:${restaurant.plan}`;
  const rules = new Map(repo.rulesFor([rest, plan]).map(r => [`${r.style}|${r.target}`, r.mode]));
  return (style) => {
    if (!style.published) return 'hidden';
    const found = [[style.slug, rest], ['*', rest], [style.slug, plan], ['*', plan]]
      .map(([s, t]) => rules.get(`${s}|${t}`)).find(Boolean);
    if (found) return found;
    return style.price > 0 ? 'locked' : 'free';
  };
}

module.exports = { stateFinder };
