/**
 * Whole-number percentages that add up to 100 (largest remainder), so the printed shares
 * of a split never total 99 or 101
 */
export function withShares<T extends { count: number }>(parts: T[]): (T & { share: number })[] {
  const total = parts.reduce((sum, p) => sum + p.count, 0);
  if (total === 0) return parts.map((p) => ({ ...p, share: 0 }));
  const exact = parts.map((p) => (p.count / total) * 100);
  const shares = exact.map(Math.floor);
  const order = exact
    .map((value, i) => ({ i, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest);
  const missing = 100 - shares.reduce((a, b) => a + b, 0);
  for (let k = 0; k < missing; k++) shares[order[k]!.i]! += 1;
  return parts.map((p, i) => ({ ...p, share: shares[i]! }));
}
