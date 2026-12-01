// Pair colours: in the schedule, each pair working on a day gets its own tint, so who
// works with whom is visible at a glance. Tints are handed out per day in the order of
// the pair keys, so pairs on the same day never share one (up to PAIR_HUE_COUNT pairs)
// and every load shows the same colours. `app.css` defines one `.pair-N` class per hue.

export const PAIR_HUE_COUNT = 8;

/** The hue index (0 … PAIR_HUE_COUNT − 1) of every pair working on one day. */
export function pairHues(pairKeys: Iterable<string>): Map<string, number> {
  const sorted = [...new Set(pairKeys)].sort();
  return new Map(sorted.map((key, index) => [key, index % PAIR_HUE_COUNT]));
}
