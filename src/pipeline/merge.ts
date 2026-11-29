import type { Span } from "./regex";

// Cover the entire overlapping region. The longest match supplies its label.
export function merge(spans: Span[]): Span[] {
  const sorted = [...spans].sort((a, b) => a.start - b.start || b.end - a.end);
  const result: Span[] = [];
  let longest = 0;
  for (const s of sorted) {
    const last = result.at(-1);
    const length = s.end - s.start;
    if (!last || s.start >= last.end) {
      result.push({ ...s });
      longest = length;
    } else {
      last.end = Math.max(last.end, s.end);
      if (length > longest) {
        last.type = s.type;
        longest = length;
      }
    }
  }
  return result;
}
