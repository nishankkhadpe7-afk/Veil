import { useState } from "react";
import type { prepareRequest } from "../pipeline/request";
import { exportPrompt } from "../pipeline/external";
import { rehydrate } from "../pipeline/rehydrate";
export function ExternalAI({
  request,
  reduced,
  confirmed,
}: {
  request: ReturnType<typeof prepareRequest>;
  reduced: boolean;
  confirmed: boolean;
}) {
  const [exported, setExported] = useState<Awaited<
    ReturnType<typeof exportPrompt>
  > | null>(null);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const restored = answer && rehydrate(answer, request.vault);
  const allowed =
    (!reduced || confirmed) && request.maskedValuesInRequest === 0;
  async function copy() {
    try {
      const clipboard = navigator.clipboard;
      setExported(
        await exportPrompt(
          request,
          reduced,
          confirmed,
          clipboard?.writeText?.bind(clipboard),
        ),
      );
    } catch {
      setError("Review the outgoing text before copying.");
    }
  }
  return (
    <section className="panel">
      <h2>Use another AI</h2>
      <p>Keep this tab open — the vault is memory-only.</p>
      <button disabled={!allowed} onClick={copy}>
        Copy safe prompt
      </button>
      {error && <p role="alert">{error}</p>}
      {allowed && exported && (
        <>
          {exported.copied ? (
            <p role="status">Prompt copied.</p>
          ) : (
            <label>
              Select and copy this reviewed prompt
              <textarea
                readOnly
                onFocus={(e) => e.target.select()}
                value={exported.text}
              />
            </label>
          )}
          <label>
            Paste answer back
            <textarea
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
            />
          </label>
          {restored && (
            <>
              <h3>Locally restored answer</h3>
              <pre>{restored.text}</pre>
              {restored.missing.length > 0 && (
                <p>Missing or altered: {restored.missing.join(", ")}</p>
              )}
              {restored.unmatched.length > 0 && (
                <p>Unrecognized: {restored.unmatched.join(", ")}</p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
