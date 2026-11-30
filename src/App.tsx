import { useEffect, useRef, useState } from "react";
import { capability } from "./lib/capability";
import { Diagnostics } from "./components/Diagnostics";
import { configured, enable } from "./lib/firebase";
import { scan, run, type PipelineResult, type Step } from "./pipeline/run";
import { prepareRequest, maskedSpans } from "./pipeline/request";
import { merge } from "./pipeline/merge";
import { nanoReadImage } from "./pipeline/image";
import { type Task } from "./pipeline/tasks";
import { samples } from "./samples";
import { Header, Stepper, Hero, type Phase } from "./components/Panels";
import { DeviceZone, CloudZone } from "./components/InputPanel";
import { Dock } from "./components/Dock";
import { getDisclosureRecommendations } from "./veil-core/disclosure";
import {
  getShieldRecommendations,
  type ShieldPreset,
} from "./veil-core/shield";

export type Review = Awaited<ReturnType<typeof scan>>;

export default function App() {
  const [raw, setRaw] = useState(""),
    [task, setTask] = useState<Task>("Explain");
  const [status, setStatus] = useState("Checking…"),
    [device, setDevice] = useState(false);
  const [offline, setOffline] = useState(false),
    [confirmed, confirm] = useState(false);
  const [review, setReview] = useState<Review | null>(null);
  const [result, setResult] = useState<PipelineResult | null>(null),
    [steps, setSteps] = useState<Step[]>([]);
  const [busy, setBusy] = useState(""),
    [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);
  const [autoAsk, setAutoAsk] = useState(false);
  const [keptTypes, setKeptTypes] = useState<Set<string>>(new Set());
  const active = maskedSpans(review?.spans ?? [], keptTypes);
  const disclosure = getDisclosureRecommendations(
  task,
  [...new Set(review?.spans.map((span) => span.type) ?? [])],
);
const [shieldPreset, setShieldPreset] =
  useState<ShieldPreset>("Finance");

const shield = getShieldRecommendations(
  shieldPreset,
  [...new Set(review?.spans.map((span) => span.type) ?? [])],
);

function applyShield() {
  if (!review) return;

  const next = new Set(keptTypes);

  shield.recommendedTypes.forEach((type) => {
    next.delete(type);
  });

  setKeptTypes(next);
  setRevision((n) => n + 1);
  confirm(false);
  setResult(null);
  setSteps(review.steps);
}
  const [revision, setRevision] = useState(0);
  const [phase, setPhase] = useState<Phase>("idle");
  const startup=useRef<Promise<boolean>|null>(null);
  const [initialization,setInitialization]=useState<Awaited<ReturnType<typeof enable>>>();
  function startNano(){
    return enable(n=>setStatus("downloading "+Math.round(n*100)+"%"),()=>setStatus("Warming up…")).then(record=>{
      setInitialization(record);
      setStatus("available");setDevice(true);return true;
    }).catch(()=>{setStatus("unavailable");setError("Gemini Nano could not start. Review the pattern-only scan.");return false;});
  }
  useEffect(() => {
    startup.current=capability().then(state=>{
      setStatus(state);
      return configured && state==="available"?startNano():false;
    });
  }, []);
  useEffect(() => {
    if (!result) return;
    setPhase(result.receipt.payload === null ? "idle" : "back");
    const t = setTimeout(() => setPhase("idle"), 1400);
    return () => clearTimeout(t);
  }, [result]);
  function reset() {
    setKeptTypes(new Set());
    setRevision((n) => n + 1);
    setReview(null);
    setResult(null);
    confirm(false);
    setSteps([]);
    setError("");
  }
  function edit(value: string) {
    reset();
    setRaw(value);
  }
  async function work(label: string, fn: () => Promise<void>) {
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy("");
    }
  }
  function activate() {
    void work("Preparing local model…", async () => {
      setStatus("downloading 0%");
      try {
        const record=await enable((n) =>
          setStatus("downloading " + Math.round(n * 100) + "%"),
          ()=>setStatus("Warming up…"),
        );
        setInitialization(record);
      } catch (error) {
        setStatus(await capability());
        throw error;
      }
      setStatus("available");
      setDevice(true);
      reset();
    });
  }
  function loadImage(file: File) {
    if (!device || busy) return;
    void work("Reading image on device…", async () => {
      const { raw, review } = await nanoReadImage(file);
      edit(raw);
      setReview(review);
      setSteps(review.steps);
    });
  }
  function detect(andAsk = false) {
    void work("Scanning on device…", async () => {
      reset();
      if(!device && startup.current)setBusy("Warming up Gemini Nano…");
      const ready=device || !!(await startup.current);
      const r = await scan(raw, ready,(part,total)=>setBusy("Scanning part "+part+" of "+total+"…"));
      setReview(r);
      setSteps(r.steps);
      if (
        andAsk &&
        autoAsk &&
        device &&
        configured &&
        !r.reduced &&
        !r.ambiguous &&
        !offline &&
        navigator.onLine
      ) {
        await answer(r, r.spans, false);
      } else if (andAsk)
        setError("Review the scan before sending this document.");
    });
  }
  function changeSpans(spans: Review["spans"]) {
    if (review) {
      setRevision((n) => n + 1);
      setReview({ ...review, spans: merge(spans) });
      confirm(false);
      setResult(null);
      setSteps(review.steps);
      setError("");
    }
  }
  function addSelection() {
    const el = input.current;
    if (!review || !el || el.selectionStart === el.selectionEnd) {
      setError("Select text in the Source tab first.");
      return;
    }
    // An explicit selection takes priority over a previous keep-by-type choice.
    const nextKept = new Set(keptTypes);
    nextKept.delete("OTHER");
    for (const span of review.spans) {
      if (span.start < el.selectionEnd && span.end > el.selectionStart)
        nextKept.delete(span.type);
    }
    setKeptTypes(nextKept);
    changeSpans([
      ...review.spans,
      { start: el.selectionStart, end: el.selectionEnd, type: "OTHER" },
    ]);
  }
  function toggleType(type: string) {
    if (!review) return;
    const next = new Set(keptTypes);
    if (next.has(type)) next.delete(type);
    else next.add(type);
    setKeptTypes(next);
    setRevision((n) => n + 1);
    confirm(false);
    setResult(null);
    setSteps(review.steps);
  }
  async function answer(current: Review, spans: typeof active, approval: boolean) {
    setResult(null);
    setSteps(current.steps);
    if (!offline && navigator.onLine) setPhase("out");
    try {
      const r = await run(
        raw,
        spans,
        task,
        { ...current, confirmed: approval, offline, device },
        (s) => setSteps((old) => [...old, s]),
      );
      setResult(r);
      setSteps(r.receipt.steps);
    } catch (e) {
      setPhase("idle");
      throw e;
    }
  }
  function send() {
    if (review)
      void work("Running task…", () => answer(review, active, confirmed));
  }
  function loadSample(name: keyof typeof samples) {
    edit(samples[name]);
    input.current?.focus();
  }
  const local = offline || !navigator.onLine;
  const request = review && prepareRequest(raw, active, task);
  const preview = !local ? (request?.prompt ?? null) : null;
  const debug =
    import.meta.env.DEV &&
    new URLSearchParams(location.search).get("debug") === "1";
  return (
    <div
      className="app"
      onKeyDown={(e) => {
        if (e.ctrlKey && e.key === "Enter" && !e.repeat) {
          e.preventDefault();
          if (autoAsk && !busy && raw.trim() && !review) detect(true);
        }
      }}
    >
      <Header
        status={status}
        ready={device}
        enable={activate}
        enableDisabled={!configured || status === "unavailable" || !!busy}
        offline={offline}
        setOffline={(v) => {
          setOffline(v);
          setResult(null);
        }}
        autoAsk={autoAsk}
        setAutoAsk={setAutoAsk}
      />
      {!raw && <Hero load={loadSample} busy={!!busy} />}
      {raw && (
        <Stepper
          raw={raw}
          review={review}
          confirmed={confirmed}
          result={result}
          steps={steps}
          busy={busy}
        />
      )}
      <fieldset disabled={!!busy} className="stage">
        <DeviceZone
          {...{
            raw,
            edit,
            input,
            review,
            active,
            request,
            keptTypes,
toggleType,
disclosure,
shield,
shieldPreset,
setShieldPreset,
applyShield,
task,
            setTask: (v: Task) => {
              setTask(v);
              confirm(false);
              setResult(null);
            },
            detect: () => detect(),
            autoAsk,
            protectAndAsk: () => detect(true),
            loadImage,
            busy,
            changeSpans: (spans: typeof active) =>
              changeSpans([
                ...spans,
                ...(review?.spans.filter((s) => keptTypes.has(s.type)) ?? []),
              ]),
            addSelection,
            confirmed,
            confirm,
            configured,
            local,
            device,
            send,
            result,
            loadSample,
          }}
        />
        <CloudZone
          raw={raw}
          preview={preview}
          request={request}
          result={result}
          local={local}
          review={review}
          phase={phase}
        />
      </fieldset>
      {busy && (
        <p role="status" className="toast busy">
          <i /> {busy}
        </p>
      )}
      {error && (
        <p role="alert" className="toast warn">
          {error}
          <button aria-label="Dismiss" onClick={() => setError("")}>
            ×
          </button>
        </p>
      )}
      <Dock
        result={result}
        steps={steps}
        request={request}
        review={review}
        confirmed={confirmed}
        revision={revision + "-" + task + "-" + confirmed}
        diagnostics={debug ? <Diagnostics initialization={initialization}/> : null}
      />
    </div>
  );
}
