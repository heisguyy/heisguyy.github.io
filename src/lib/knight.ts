export const N = 6;
export const START = [0];

/** Squares a knight can reach from p on the 6 by 6 board. */
export const jumps = (p: number) => {
  const x = p % N, y = Math.floor(p / N);
  return [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]
    .map(([a, b]) => [x + a, y + b])
    .filter(([a, b]) => a >= 0 && b >= 0 && a < N && b < N)
    .map(([a, b]) => b * N + a);
};

/** Finishes the tour from this path, or returns null when it is a dead end. */
export function tour(path: number[]): number[] | null {
  let left = 60000;
  const seen = new Set(path), out = [...path];
  const free = (p: number) => jumps(p).filter((q) => !seen.has(q));
  const go = (): boolean => {
    if (out.length === N * N) return true;
    if (left-- < 0) return false;
    // fewest ways onward first
    const next = free(out[out.length - 1]).map((q) => [free(q).length, q]).sort((a, b) => a[0] - b[0]);
    for (const [, q] of next) { seen.add(q); out.push(q); if (go()) return true; out.pop(); seen.delete(q); }
    return false;
  };
  return go() ? out : null;
}
