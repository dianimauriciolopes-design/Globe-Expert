/** Normalise une réponse : sans accents, minuscules, sans articles ni ponctuation. */
export function normalize(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[’'`\-.,]/g, ' ')
    .replace(/\b(le|la|les|l|de|du|des|d|et|the|republique)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Distance de Levenshtein (nombre de lettres à changer). */
export function levenshtein(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/**
 * 2 = réponse exacte, 1 = petite faute tolérée, 0 = faux.
 * En mode strict (Extrême), seule une faute sur les noms longs est acceptée.
 */
export function matchAnswer(input: string, answers: string[], strict: boolean): 0 | 1 | 2 {
  const x = normalize(input);
  if (!x) return 0;
  let best: 0 | 1 = 0;
  for (const a of answers) {
    const y = normalize(a);
    if (!y) continue;
    if (x === y) return 2;
    const tol = strict ? (y.length >= 9 ? 1 : 0) : y.length >= 10 ? 2 : y.length >= 5 ? 1 : 0;
    if (tol && levenshtein(x, y) <= tol) best = 1;
  }
  return best;
}
