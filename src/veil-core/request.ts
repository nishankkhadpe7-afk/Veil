
import { redact } from "./redact";
import type { Span } from "./types";

export function prepareCoreRequest(
  raw: string,
  spans: Span[],
  taskInstruction: string,
  systemInstruction: string,
) {
  const { redacted, vault, counts } = redact(raw, spans);

  const prompt = taskInstruction + "\n\n" + redacted;

  const maskedValuesInRequest = [...vault.values()].filter(
    (value) =>
      prompt.includes(value) || systemInstruction.includes(value),
  ).length;

  return {
    prompt,
    systemInstruction,
    vault,
    counts,
    maskedValuesInRequest,
  };
}

export function authorizeCoreRequest(
  request: ReturnType<typeof prepareCoreRequest>,
  reduced: boolean,
  confirmed: boolean,
) {
  if (reduced && !confirmed) {
    throw Error(
      "Confirm the reduced-protection review before sharing.",
    );
  }

  if (request.maskedValuesInRequest) {
    throw Error(
      "Send blocked. A protected value remains in the request.",
    );
  }
}
