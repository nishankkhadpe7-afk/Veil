import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Step, PipelineResult } from "../pipeline/run";
import type { Review } from "../App";
import { samples } from "../samples";
import markUrl from "../assets/veil-mark.png";
import { configured } from "../lib/firebase";

export type Phase = "idle" | "out" | "back";

const WHERE: Record<string, string> = {
  on_device: "On device",
  in_cloud: "Gemini cloud",
  local: "Local code",
  unreported: "Unreported",
};
export function Badge({ source, fallback }: { source: string; fallback?: boolean }) {
  return (
    <span className={"badge " + (fallback ? "fallback" : source)}>
      {fallback ? "Fell back to Nano" : (WHERE[source] ?? source)}
    </span>
  );
}

export function EnvelopeMark() {
  return (
    <svg className="envelope-mark" viewBox="0 0 40 28" aria-hidden="true">
      <rect x="1" y="1" width="38" height="26" rx="3" />
      <rect className="win" x="7" y="11" width="18" height="9" rx="1.5" />
    </svg>
  );
}

function Popover({ label, className, children }: { label: ReactNode; className?: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent) {
        if (e.key !== "Escape") return;
        ref.current?.querySelector("button")?.focus();
      } else if (ref.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);
  return (
    <div className="pop" ref={ref}>
      <button type="button" className={className} aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
      </button>
      {open && <div className="pop-body">{children}</div>}
    </div>
  );
}


type Theme = "light" | "dark";
function systemTheme(): Theme {
  return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}
function activeTheme(): Theme {
  const set = document.documentElement.dataset.theme;
  return set === "dark" || set === "light" ? set : systemTheme();
}
/** Switches between light and dark. The choice is remembered; until then Veil follows the system. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(activeTheme);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const follow = () => setTheme(activeTheme());
    mq.addEventListener?.("change", follow);
    return () => mq.removeEventListener?.("change", follow);
  }, []);
  function flip() {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("veil-theme", next);
    } catch {
      /* storage can be unavailable; the choice still applies for this visit */
    }
    setTheme(next);
  }
  const dark = theme === "dark";
  return (
    <button type="button" className="plain theme-toggle" aria-pressed={dark} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={flip}>
      <svg viewBox="0 0 16 16" aria-hidden="true">
        {dark ? (
          <g>
            <circle cx="8" cy="8" r="3.3" />
            <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
              <path d="M8 .9v1.6M8 13.5v1.6M.9 8h1.6M13.5 8h1.6M3 3l1.1 1.1M11.9 11.9 13 13M3 13l1.1-1.1M11.9 4.1 13 3" />
            </g>
          </g>
        ) : (
          <path d="M14.6 10.2A6.6 6.6 0 0 1 5.8 1.4a.6.6 0 0 0-.8-.7A7.6 7.6 0 1 0 15.3 11a.6.6 0 0 0-.7-.8Z" />
        )}
      </svg>
      <span className="label">{dark ? "Light" : "Dark"}</span>
    </button>
  );
}

export function Header(p: {
  status: string;
  ready: boolean;
  enable: () => void;
  enableDisabled: boolean;
  offline: boolean;
  setOffline: (v: boolean) => void;
  autoAsk: boolean;
  setAutoAsk: (v: boolean) => void;
}) {
  const downloading = p.status.startsWith("downloading");
  const state = p.ready ? "ready" : downloading ? "loading" : p.status === "unavailable" ? "off" : "idle";
  const text = p.ready
    ? "Gemini Nano is on"
    : p.status==="Warming up…" ? p.status : downloading
      ? "Downloading Gemini Nano, " + p.status.replace("downloading ", "")
      : p.status === "unavailable"
        ? "Gemini Nano unavailable"
        : p.status === "Checking…"
          ? "Checking for Gemini Nano"
          : "Turn on Gemini Nano";
  const hint = downloading
    ? "Keep this tab open until the download finishes."
    : p.ready
      ? "Finding details and reading photos now happens on this device."
      : p.status === "downloadable"
        ? "Chrome will download the model the first time. It takes a few minutes."
        : p.status === "unavailable"
          ? "This browser can't run it. Check chrome://on-device-internals and the Prompt API flag. Pattern rules still work."
          : "Chrome has the model ready. Start a private session on this device.";
  return (
    <header className="masthead">
      <a className="logo" href="/" aria-label="Veil home">
        <img className="logo-mark" src={markUrl} alt="" width="40" height="40" />
        <span>VEIL</span>
      </a>
      {!configured ? (
        <p className="stamp" title="Details are found with pattern rules only and nothing can be sent. Add your Firebase keys to .env to turn on Gemini Nano and Gemini.">
          Demo mode <span>add Firebase keys to send</span>
        </p>
      ) : (
        <span />
      )}
      <nav className="masthead-actions" aria-label="Device and settings">
        <Popover className={"nano " + state} label={<><i aria-hidden="true" />{text}</>}>
          <h4>Gemini Nano</h4>
          <p>{hint}</p>
          {p.status==="downloadable" && <button className="btn ink" onClick={p.enable} disabled={p.enableDisabled || p.ready}>
            {p.ready ? "Running on this device" : "Turn on Gemini Nano"}
          </button>}
        </Popover>
        <ThemeToggle />
        <Popover className="plain" label="Settings">
          <h4>Settings</h4>
          <label className="setting">
            <input type="checkbox" checked={p.offline} onChange={(e) => p.setOffline(e.target.checked)} />
            <span>
              Stay offline
              <small>Answer with Gemini Nano. Nothing is sent.</small>
            </span>
          </label>
          <label className="setting">
            <input type="checkbox" checked={p.autoAsk} onChange={(e) => p.setAutoAsk(e.target.checked)} />
            <span>
              Send automatically
              <small>Ctrl+Enter scans and sends if every part completes and no matches need review. Scans can miss details.</small>
            </span>
          </label>
        </Popover>
      </nav>
    </header>
  );
}

const SLIPS: { name: keyof typeof samples; title: string; line: string }[] = [
  { name: "Job offer", title: "An offer letter", line: "Salary, PAN and a deadline" },
  { name: "Fictional bank SMS", title: "A bank SMS", line: "UPI ID, amount and reference" },
  { name: "Medical report", title: "A clinic note", line: "Patient, doctor and test history" },
  { name: "Instruction inside a document", title: "A trick document", line: "Hidden text that tries to leak a name" },
];

/** The hero is a working demonstration: the details in this sentence get blacked out on load. */
export function Hero({ load, busy }: { load: (n: keyof typeof samples) => void; busy: boolean }) {
  const parts: [string, string?][] = [
    ["Riya Vale", "PERSON_1"],
    [" was offered "],
    ["₹8,40,000", "AMOUNT_1"],
    [" a year. Her PAN is "],
    ["ABCDE1234F", "ID_1"],
    [", and she must reply to "],
    ["jobs@example.invalid", "EMAIL_1"],
    [" by Friday."],
  ];
  let n = 0;
  return (
    <section className="hero">
      <div className="hero-text">
        <h1>The small model guards. The big model thinks.</h1>
        <p className="hero-sub">
          Gemini Nano blacks out names, money and ID numbers on your device. Gemini answers using placeholders. Your
          device puts the real details back.
        </p>
      </div>
      <figure className="demo" aria-label="Example: personal details are replaced before anything is sent">
        <p className="demo-sheet">
          {parts.map(([text, token], i) =>
            token ? (
              <span key={i} className="demo-redact" style={{ ["--i" as string]: n++ }}>
                <span className="demo-value">{text}</span>
                <span className="demo-token">⟦{token}⟧</span>
              </span>
            ) : (
              <span key={i}>{text}</span>
            ),
          )}
        </p>
        <figcaption>What Gemini receives. The real details never leave this page.</figcaption>
      </figure>
      <div className="slips">
        <h2 className="slips-title">Or start with a made-up one.</h2>
        <div className="slips-row">
          {SLIPS.map((s, i) => (
            <button key={s.name} className="slip" style={{ ["--r" as string]: [-1.2, 0.8, -0.4, 1.1][i] + "deg" }} disabled={busy} onClick={() => load(s.name)}>
              <strong>{s.title}</strong>
              <span>{s.line}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

function last(steps: Step[], names: string[]) {
  return [...steps].reverse().find((x) => names.includes(x.name));
}
export function Stepper({
  raw,
  review,
  confirmed,
  result,
  steps,
  busy,
}: {
  raw: string;
  review: Review | null;
  confirmed: boolean;
  result: PipelineResult | null;
  steps: Step[];
  busy: string;
}) {
  const guard = steps.find((s) => s.inferenceSource === "on_device") ?? steps.find((s) => s.name === "Pattern scan");
  const think = last(steps, ["Reviewed task", "Local task"]);
  const restore = last(steps, ["Restore tokens"]);
  const ok = !!result && !result.failure;
  const items: { name: string; done: boolean; step?: Step; note?: string }[] = [
    { name: "Add", done: !!raw.trim() },
    { name: "Black out", done: !!review, step: guard,note:busy.startsWith("Scanning part")?busy:undefined },
    {
      name: "Check",
      done: !!review && (!review.reduced || confirmed || !!result),
      note: review && review.reduced && !confirmed ? "Needs your approval" : undefined,
    },
    { name: "Ask", done: ok, step: think },
    { name: "Restore", done: ok, step: restore, note: ok && !restore ? "Answered on device" : undefined },
  ];
  const current = items.findIndex((i) => !i.done);
  return (
    <ol className="track" aria-label="Progress">
      {items.map((it, i) => (
        <li
          key={it.name}
          className={(it.done ? "done" : i === current ? "now" : "") + (i === current && busy ? " working" : "")}
          aria-current={i === current ? "step" : undefined}
        >
          <span className="track-name">{it.name}</span>
          {it.step ? (
            <span className="track-meta">
              <Badge source={it.step.inferenceSource} /> {it.step.ms} ms
            </span>
          ) : (
            it.note && <span className="track-meta">{it.note}</span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function Ledger({ result, steps }: { result: PipelineResult | null; steps: Step[] }) {
  const json = result ? JSON.stringify({ ledger: result.receipt }, null, 2) : "";
  function download() {
    const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "veil-disclosure-ledger.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  if (!steps.length) return <p className="quiet-text">Every step Veil takes is recorded here, with where it ran.</p>;
  return (
    <div className="ledger">
      <table>
        <thead>
          <tr>
            <th>Step</th>
            <th>Where it ran</th>
            <th>Time</th>
            <th>Result</th>
          </tr>
        </thead>
        <tbody>
          {steps.map((s, i) => (
            <tr key={i}>
              <td>{s.name}</td>
              <td>
                <Badge source={s.inferenceSource} />
              </td>
              <td className="num">{s.ms} ms</td>
              <td className={s.ok ? "ok" : "bad"}>{s.ok ? "Done" : "Failed"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {result && (
        <div className="ledger-foot">
          <p>
            {result.receipt.payload === null
              ? "Nothing was sent to Gemini."
              : `Sent ${Array.from(result.receipt.payload).length} characters to Gemini, containing ${result.receipt.maskedValuesInRequest ?? 0} of your blacked-out details.`}
          </p>
          <button className="btn quiet" onClick={download}>
            Download the ledger
          </button>
        </div>
      )}
    </div>
  );
}
