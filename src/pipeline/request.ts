import { redact } from "./redact";
import type { Span } from "./regex";
export function maskedSpans(spans: Span[], keptTypes: ReadonlySet<string>) {
  return spans.filter((span) => !keptTypes.has(span.type));
}
import { tasks, policy, type Task } from "./tasks";
export function prepareRequest(raw: string, spans: Span[], task: Task) {
  const { redacted, vault, counts } = redact(raw, spans);
  const prompt = tasks[task] + "\n\n" + redacted;
  const maskedValuesInRequest = [...vault.values()].filter(
    (value) => prompt.includes(value) || policy.includes(value),
  ).length;
  return {
    prompt,
    systemInstruction: policy,
    vault,
    counts,
    maskedValuesInRequest,
  };
}
export function authorizeRequest(
  request: ReturnType<typeof prepareRequest>,
  reduced: boolean,
  confirmed: boolean,
) {
  if (reduced && !confirmed)
    throw Error("Confirm the reduced-protection review before sharing.");
  if (request.maskedValuesInRequest)
    throw Error("Send blocked. A protected value remains in the request.");
}
