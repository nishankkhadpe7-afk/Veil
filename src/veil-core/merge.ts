
import type { Span } from "./types";

// Cover the entire overlapping region.
// The longest match supplies its label.
export function merge(spans: Span[]): Span[] {
  const sorted = [...spans].sort(
    (a, b) => a.start - b.start || b.end - a.end,
  );

  const result: Span[] = [];
  let longest = 0;

  for (const span of sorted) {
    const last = result.at(-1);
    const length = span.end - span.start;

    if (!last || span.start >= last.end) {
      result.push({ ...span });
      longest = length;
    } else {
      last.end = Math.max(last.end, span.end);

      if (length > longest) {
        last.type = span.type;
        longest = length;
      }
    }
  }

  return result;
}
