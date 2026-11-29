import { merge } from "./merge";
import type { Span } from "./regex";
export function redact(text: string, spans: Span[]) {
  const vault = new Map<string, string>();
  const tokens = new Map<string, string>();
  const counts: Record<string, number> = {};
  const counters: Record<string, number> = {};
  let end = 0,
    redacted = "";
  for (const span of merge(spans)) {
    const value = text.slice(span.start, span.end);
    let token = tokens.get(value);
    if (!token) {
      do {
        counters[span.type] = (counters[span.type] ?? 0) + 1;
        token = "⟦" + span.type + "_" + counters[span.type] + "⟧";
      } while (text.includes(token));
      tokens.set(value, token);
      vault.set(token, value);
    }
    counts[span.type] = (counts[span.type] ?? 0) + 1;
    redacted += text.slice(end, span.start) + token;
    end = span.end;
  }
  return { redacted: redacted + text.slice(end), vault, counts };
}
