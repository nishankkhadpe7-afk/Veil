import { useEffect, useState, type ReactNode, type RefObject } from "react";
import type { PipelineResult } from "../pipeline/run";
import type { prepareRequest } from "../pipeline/request";
import type { Span } from "../pipeline/regex";
import {nameCue} from "../pipeline/regex";
import {AnswerText} from "./AnswerText";
import { tasks, type Task } from "../pipeline/tasks";
import type { Review } from "../App";
import { samples } from "../samples";
import { Badge, type Phase } from "./Panels";
import type { DisclosureSuggestion } from "../veil-core/disclosure";
import type { ShieldPreset } from "../veil-core/shield";
import { getShieldRecommendations } from "../veil-core/shield";

type Request = ReturnType<typeof prepareRequest>;
const TOKEN = /(⟦[^⟦⟧\n]+⟧)/g;
const TASK_LABEL: Record<string, string> = { Explain: "Explain it", Reply: "Draft a reply", "Risk check": "Find risks" };
const TYPE_LABEL: Record<string, string> = {
  PERSON: "Names",
  EMAIL: "Emails",
  PHONE: "Phone numbers",
  AMOUNT: "Amounts",
  DATE: "Dates",
  ID_NUMBER: "ID numbers",
  ACCOUNT: "Account codes",
  CARD: "Card numbers",
  UPI: "UPI IDs",
  TXN_REF: "Transaction refs",
  ADDRESS: "Addresses",
  ORG: "Organisations",
  MEDICAL: "Medical details",
  CREDENTIAL: "Keys and passwords",
  DATE_OF_BIRTH: "Birth dates",
  IP: "IP addresses",
  OTHER: "Your selections",
};
const label = (t: string) => TYPE_LABEL[t] ?? t.charAt(0) + t.slice(1).toLowerCase().replace(/_/g, " ");

/** Text with ⟦TOKENS⟧ set in mono. Never receives raw values. */
export function Tokenized({ text }: { text: string }) {
  return <>{text.split(TOKEN).map((part, i) => (i % 2 ? <code key={i} className="tok">{part}</code> : part))}</>;
}

/** The model's placeholder answer with the real details put back, on this device. */
export function Restored({ masked, vault }: { masked: string; vault: Map<string, string> }) {
  return (
    <>
      {masked.split(TOKEN).map((part, i) => {
        if (i % 2 === 0) return part;
        const value = vault.get(part);
        return value === undefined ? (
          <code key={i} className="tok unknown" title="Veil didn't create this placeholder, so it was left as it is">
            {part}
          </code>
        ) : (
          <mark key={i} className="restored" style={{ ["--i" as string]: i }} title={"Put back on this device in place of " + part}>
            {value}
          </mark>
        );
      })}
    </>
  );
}

function Redacted({
  raw,
  spans,
  active,
  keptTypes,
  request,
  unmask,
  remask,
}: {
  raw: string;
  spans: Span[];
  active: Span[];
  keptTypes: Set<string>;
  request: Request | null;
  unmask: (s: Span) => void;
  remask: (type: string) => void;
}) {
  const tokenOf = new Map<string, string>();
  request?.vault.forEach((value, token) => tokenOf.set(value, token));
  const out: ReactNode[] = [];
  let at = 0;
  for (const s of [...spans].sort((a, b) => a.start - b.start)) {
    if (s.start < at) continue;
    out.push(raw.slice(at, s.start));
    const value = raw.slice(s.start, s.end);
    if (active.includes(s) && !keptTypes.has(s.type)) {
      const token = (tokenOf.get(value) ?? s.type).replace(/[⟦⟧]/g, "");
      out.push(
        <button
          key={s.start}
          type="button"
          className="redaction"
          aria-label={`${label(s.type)}: blacked out as ${token}. Press to send this detail as it is.`}
          onClick={() => unmask(s)}
        >
          <span className="redaction-ghost" aria-hidden="true">{value}</span>
          <span className="redaction-tag" aria-hidden="true">{token}</span>
          <span className="peek" role="tooltip">
            <strong>{value}</strong>
            <span>Stays on this device. Click to send it as it is.</span>
          </span>
        </button>,
      );
    } else {
      out.push(
        <button key={s.start} type="button" className="shown" title="You chose to send this as it is. Click to black it out again." onClick={() => remask(s.type)}>
          {value}
        </button>,
      );
    }
    at = s.end;
  }
  out.push(raw.slice(at));
  return <div className="letter">{out}</div>;
}

type DeviceProps = {
  raw: string;
  edit: (v: string) => void;
  input: RefObject<HTMLTextAreaElement | null>;
  review: Review | null;
  active: Span[];
  request: Request | null;
  keptTypes: Set<string>;
toggleType: (t: string) => void;
disclosure: DisclosureSuggestion;
shield: ReturnType<typeof getShieldRecommendations>;
shieldPreset: ShieldPreset;
setShieldPreset: (preset: ShieldPreset) => void;
applyShield: () => void;
task: Task;
  setTask: (t: Task) => void;
  detect: () => void;
  autoAsk: boolean;
  protectAndAsk: () => void;
  changeSpans: (s: Span[]) => void;
  addSelection: () => void;
  confirmed: boolean;
  confirm: (v: boolean) => void;
  configured: boolean;
  local: boolean;
  device: boolean;
  loadImage: (file: File) => void;
  busy: string;
  send: () => void;
  result: PipelineResult | null;
  loadSample: (n: keyof typeof samples) => void;
};

export function DeviceZone(p: DeviceProps) {
  const { raw, review, active, request, result } = p;
  const [tab, setTab] = useState<"review" | "source" | "image">("source");
  useEffect(() => setTab(review ? "review" : "source"), [review === null]);
  const types = review ? [...new Set(review.spans.map((s) => s.type))].map((t) => [t, review.spans.filter((s) => s.type === t).length] as const) : [];
  const canSend = review ? p.configured && (p.local ? p.device : !review.reduced || p.confirmed) : false;
  const hidden = request?.vault.size ?? 0;
  return (
    <section className="sheet" aria-labelledby="sheet-title">
      <header className="sheet-head">
        <div>
          <h2 id="sheet-title">Your copy.</h2>
          <p>The original stays in this tab, in memory. It is never uploaded.</p>
        </div>
        <div className="tasks" role="radiogroup" aria-label="What should the AI do?">
          {(Object.keys(tasks) as Task[]).map((t) => (
            <button key={t} type="button" role="radio" aria-checked={p.task === t} onClick={() => p.setTask(t)}>
              {TASK_LABEL[t] ?? t}
            </button>
          ))}
        </div>
      </header>

      <div className="shield-panel">
  <strong>Privacy Shield</strong>

  <select
    aria-label="Choose privacy shield"
    value={p.shieldPreset}
    onChange={(e) =>
      p.setShieldPreset(e.target.value as ShieldPreset)
    }
  >
    <option value="Finance">Finance</option>
    <option value="Health">Health</option>
    <option value="Legal">Legal</option>
    <option value="Career">Career</option>
  </select>

  <p>{p.shield.description}</p>

  <p>
    Detected categories to protect:{" "}
    {p.shield.recommendedTypes.length
      ? p.shield.recommendedTypes.join(", ")
      : "None detected yet"}
  </p>

  <button
    type="button"
    className="btn quiet"
    disabled={!review || p.shield.recommendedTypes.length === 0}
    onClick={p.applyShield}
  >
    Apply protection
  </button>
</div>

      <div className="views" role="tablist" aria-label="Document view">
        <button role="tab" type="button" aria-selected={tab === "review"} disabled={!review} onClick={() => setTab("review")}>
          Redacted
        </button>
        <button role="tab" type="button" aria-selected={tab === "source"} onClick={() => setTab("source")}>
          Edit text
        </button>
        <button role="tab" type="button" aria-selected={tab === "image"} onClick={() => setTab("image")}>
          Photo
        </button>
      </div>

      <div className="page">
        {review && (
  <div className="hint" role="status">
    <strong>Local disclosure suggestion</strong>
    <p>{p.disclosure.reason}</p>
    <p>
      Relevant detected fields:{" "}
      {p.disclosure.recommendedTypes.length
        ? p.disclosure.recommendedTypes.join(", ")
        : "None recommended"}
    </p>
    <small>
      Suggestions only. Nothing is automatically disclosed.
      Review and choose each field yourself.
    </small>
  </div>
)}
        {tab === "source" && (
          <>
            <textarea
              ref={p.input}
              aria-label="Document text"
              spellCheck={false}
              placeholder="Paste a letter, a bank message, a medical note…"
              value={raw}
              onChange={(e) => p.edit(e.target.value)}
            />
            {review && (
              <p className="page-foot">
                Missed something? Select it above and{" "}
                <button type="button" className="link" onClick={p.addSelection}>
                  black out the selection
                </button>
                .
              </p>
            )}
          </>
        )}
        {tab === "review" && review && (
          <Redacted
            raw={raw}
            spans={review.spans}
            active={active}
            keptTypes={p.keptTypes}
            request={request}
            unmask={(s) => p.changeSpans(active.filter((x) => x !== s))}
            remask={p.toggleType}
          />
        )}
        {tab === "image" && (
          <label
            className={"drop" + (p.device ? "" : " off")}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              const file = e.dataTransfer.files[0];
              if (p.device && !p.busy && file) p.loadImage(file);
            }}
          >
            <strong>{p.device ? "Drop a photo of a document" : "Turn on Gemini Nano to read photos"}</strong>
            <span>JPEG or PNG. Gemini Nano reads it here and the photo is never sent.</span>
            <input
              type="file"
              accept="image/jpeg,image/png"
              disabled={!p.device || !!p.busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) p.loadImage(file);
              }}
            />
          </label>
        )}
      </div>

      {review && (
        <div className="kinds" aria-label="Details found">
          {types.length === 0 ? (
            <p className="quiet-text">Nothing found. Select any private text in Edit text to black it out.</p>
          ) : (
            types.map(([type, n]) => {
              const kept = p.keptTypes.has(type);
              return (
                <button
                  key={type}
                  type="button"
                  className={"kind" + (kept ? " kept" : "")}
                  aria-pressed={!kept}
                  title={kept ? "Being sent as written. Click to black out." : "Blacked out. Click to send as written."}
                  onClick={() => p.toggleType(type)}
                >
                  <span className="kind-swatch" aria-hidden="true" />
                  {label(type)} <span className="kind-n">{n}</span>
                </button>
              );
            })
          )}
          {p.task === "Risk check" && types.some(([t]) => t === "AMOUNT" || t === "DATE") && (
            <p className="hint">Risk answers are better when amounts and dates are sent. Click them to include.</p>
          )}
        </div>
      )}

      {review?.reduced && (
        <div className="approve">
          <p>
            <strong>
              {review.total
                ? `Gemini Nano checked ${review.completed} of ${review.total} parts of this document.`
                : "Only pattern rules checked this document."}
            </strong>{" "}
            Names and addresses can slip through. Read the window on the right before sending.
          </p>
          <label>
            <input type="checkbox" checked={p.confirmed} onChange={(e) => p.confirm(e.target.checked)} />
            I've checked it
          </label>
        </div>
      )}

      <div className="act">
        {!review ? (
          <>
            <button className="btn ink big" type="button" disabled={!raw.trim()} onClick={p.detect}>
              Black out private details
            </button>
            {p.autoAsk && (
              <button className="btn quiet" type="button" disabled={!raw.trim()} onClick={p.protectAndAsk}>
                Black out and send
              </button>
            )}
            <span className="act-note">{p.device ? "Gemini Nano and pattern rules" : "Pattern rules only"}</span>
          </>
        ) : (
          <>
            <button className="btn blue big" type="button" disabled={!canSend} onClick={p.send}>
              {p.local ? "Answer on this device" : `Send to Gemini with ${hidden} detail${hidden === 1 ? "" : "s"} hidden`}
            </button>
            <button type="button" className="btn quiet" onClick={p.detect}>
              Check again
            </button>
            {!p.configured && <span className="act-note">Add Firebase keys to send.</span>}
          </>
        )}
      </div>

      {result && (
        <article className={"reply-sheet" + (result.failure ? " failed" : "")} aria-live="polite">
          <h3>{result.failure ? "That didn't finish." : "The answer."}</h3>
          <div className="reply-body">
            {result.failure ? (
              result.failure
            ) : result.maskedAnswer && request ? (
              <AnswerText text={result.maskedAnswer} leaf={s=><Restored masked={s} vault={request.vault}/>}/>
            ) : (
              <AnswerText text={result.answer}/>
            )}
          </div>
          {!result.failure && (
            <p className="reply-note">
              {result.maskedAnswer ? "Highlighted details were put back on your device." : result.label}
              {result.unmatched.length > 0 && ` Unknown placeholders left as they are: ${result.unmatched.join(", ")}.`}
            </p>
          )}
        </article>
      )}
    </section>
  );
}

export function CloudZone({
  raw,
  preview,
  request,
  result,
  local,
  review,
  phase,
}: {
  raw:string;
  preview: string | null;
  request: Request | null;
  result: PipelineResult | null;
  local: boolean;
  review: Review | null;
  phase: Phase;
}) {
  const payload = result ? result.receipt.payload : preview;
  const sent = !!result && result.receipt.payload !== null;
  const think = result?.receipt.steps.filter((s) => s.name === "Reviewed task").at(-1);
  const leaks = result ? result.receipt.maskedValuesInRequest : (request?.maskedValuesInRequest ?? null);
  return (
    <section className={"envelope " + phase} aria-labelledby="env-title">
      <header className="env-head">
        <h2 id="env-title">What Gemini sees.</h2>
        <p>Only what shows through this window leaves your device.</p>
      </header>

      <div className={"window" + (payload ? " filled" : "") + (sent ? " sent" : "")}>
        {!review && <p className="window-empty">Nothing yet. Black out a document and the message for Gemini appears here.</p>}
        {review && (local || payload === null) && !sent && (
          <p className="window-empty">
            You're offline, so nothing is sent. Gemini Nano answers on this device.
          </p>
        )}
        {payload && (
          <>
            <pre className="window-text">
              <Tokenized text={payload} />
            </pre>
            <p className={"count" + (leaks ? " bad" : "")}>
              <span className="count-n">{leaks ?? 0}</span>
              <span>
                {leaks ? "of the details Veil hid are still in this message, so sending is blocked." : leaks === 0 ? "of the details Veil hid are in this message." : ""}
                {nameCue.test(raw) && review && !review.spans.some(s=>s.type==="PERSON") && <small>Names found: 0. Check the greeting and name fields before sharing.</small>}
                <small>Veil checks the exact text before it goes. Read it anyway: no detector is perfect.</small>
              </span>
            </p>
          </>
        )}
      </div>

      {sent && result?.maskedAnswer && (
        <article className="carbon">
          <h3>
            Gemini's answer, as it was written
            {think && (
              <span className="carbon-meta">
                <Badge source={think.inferenceSource} fallback={think.inferenceSource === "on_device"} /> {think.ms} ms
              </span>
            )}
          </h3>
          <AnswerText text={result.maskedAnswer} leaf={s=><Tokenized text={s}/>}/>
          {think?.inferenceSource === "on_device" && <p className="carbon-note">Gemini couldn't be reached. Nano answered locally. {result.cloudIssue}</p>}
        </article>
      )}

      {request && payload && (
        <details className="fine">
          <summary>Instructions sent with it</summary>
          <pre>{request.systemInstruction}</pre>
        </details>
      )}
    </section>
  );
}
