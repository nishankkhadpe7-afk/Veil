import { useState, type ReactNode } from "react";
import type { PipelineResult, Step } from "../pipeline/run";
import type { prepareRequest } from "../pipeline/request";
import type { Review } from "../App";
import { ExternalAI } from "./ExternalAI";
import { Ledger } from "./Panels";

type Tab = "ledger" | "external" | "debug";

export function Dock({
  result,
  steps,
  request,
  review,
  confirmed,
  revision,
  diagnostics,
}: {
  result: PipelineResult | null;
  steps: Step[];
  request: ReturnType<typeof prepareRequest> | null;
  review: Review | null;
  confirmed: boolean;
  revision: string;
  diagnostics: ReactNode;
}) {
  const [open, setOpen] = useState<Tab | null>(diagnostics ? "debug" : null);
  const tabs: [Tab, string, string][] = [
    [
      "ledger",
      "Disclosure ledger",
      steps.length ? steps.length + " steps" : "",
    ],
    ["external", "Use with another AI chat", request ? "ready" : ""],
  ];
  if (diagnostics) tabs.push(["debug", "Diagnostics", "dev"]);
  return (
    <aside
      className={"dock" + (open ? " open" : "")}
      aria-label="Ledger and tools"
    >
      <div className="dock-bar" role="group" aria-label="Workspace panels">
        {tabs.map(([id, label, meta]) => (
          <button
            key={id}
            type="button"
            aria-expanded={open === id}
            aria-controls="workspace-panel"
            onClick={() => setOpen(open === id ? null : id)}
          >
            {label}
            {meta && <small>{meta}</small>}
          </button>
        ))}
        <button
          type="button"
          className="dock-toggle"
          aria-label={open ? "Close panel" : "Open panel"}
          onClick={() => setOpen(open ? null : "ledger")}
        >
          {open ? "▾" : "▴"}
        </button>
      </div>
      <div className="dock-body" id="workspace-panel" hidden={!open}>
        {open === "ledger" && <Ledger result={result} steps={steps} />}
        <div hidden={open !== "external"}>
          {request && review ? (
            <ExternalAI
              key={revision}
              request={request}
              reduced={review.reduced}
              confirmed={confirmed}
            />
          ) : (
            <p className="muted">
              Scan a document first. Then copy the masked prompt into ChatGPT,
              Claude or Gemini, paste the reply back, and VEIL restores the real
              values here.
            </p>
          )}
        </div>
        {open === "debug" && diagnostics}
      </div>
    </aside>
  );
}
