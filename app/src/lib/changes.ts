// Questions about the years in which borders change. `changeYears` is BuildIndex.changeYears:
// sorted, and each entry is a year whose filled territories differ from the year before.

/** Index of the first entry greater than `value`, or the length if there is none. */
function firstAbove(sorted: readonly number[], value: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid]! <= value) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Whether the map can look different in year `b` than in year `a`. When it can't, the
 * globe skips the redraw. Ordering works across the BCE/CE boundary because there is no
 * year 0 to skip: -1 (1 BCE) is directly followed by 1 (1 CE).
 */
export function bordersDiffer(changeYears: readonly number[], a: number, b: number): boolean {
  if (a === b) return false;
  const [lo, hi] = a < b ? [a, b] : [b, a];
  const i = firstAbove(changeYears, lo);
  return i < changeYears.length && changeYears[i]! <= hi;
}

/** The latest change before `year`: where the borders shown in `year` began, or earlier. */
export function previousChange(changeYears: readonly number[], year: number): number | undefined {
  const i = firstAbove(changeYears, year - 1e-9) - 1;
  return i >= 0 ? changeYears[i] : undefined;
}

/** The first change after `year`. */
export function nextChange(changeYears: readonly number[], year: number): number | undefined {
  const i = firstAbove(changeYears, year);
  return i < changeYears.length ? changeYears[i] : undefined;
}
