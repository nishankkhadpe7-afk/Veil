
import type { Span } from "./types";
import { merge } from "./merge";

function validateSpans(text: string, spans: Span[]) {
  if (!Array.isArray(spans)) {
    throw new Error("Invalid redaction spans");
  }

  for (const span of spans) {
    if (
      !span ||
      !Number.isInteger(span.start) ||
      !Number.isInteger(span.end) ||
      span.start < 0 ||
      span.end <= span.start ||
      span.end > text.length ||
      typeof span.type !== "string" ||
      !span.type.trim()
    ) {
      throw new Error("Invalid redaction span");
    }
  }
}

export function redact(text: string, spans: Span[]) {
  validateSpans(text, spans);

  const vault = new Map<string, string>();
  const tokens = new Map<string, string>();
  const counts: Record<string, number> = {};
  const counters: Record<string, number> = {};

  let end = 0;
  let redacted = "";

  for (const span of merge(spans)) {
    const value = text.slice(span.start, span.end);
    let token = tokens.get(value);

    if (!token) {
      do {
        counters[span.type] = (counters[span.type] ?? 0) + 1;
        token = `⟦${span.type}_${counters[span.type]}⟧`;
      } while (text.includes(token));

      tokens.set(value, token);
      vault.set(token, value);
    }

    counts[span.type] = (counts[span.type] ?? 0) + 1;
    redacted += text.slice(end, span.start) + token;
    end = span.end;
  }

  return {
    redacted: redacted + text.slice(end),
    vault,
    counts,
  };
}
