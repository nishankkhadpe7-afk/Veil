<p align="center">
  <img src="docs/banner.png" alt="Veil" width="640" />
</p>

<h1 align="center">The small model guards.<br/>The big model thinks.</h1>

<p align="center">
  <b>Veil is a privacy layer for AI.</b> Gemini Nano blacks out names, money and ID numbers <i>on your device</i>,<br/>
  Gemini answers using placeholders, and your device puts the real details back.
</p>

<p align="center">
  <a href="https://firebase.google.com/docs/ai-logic"><img alt="Firebase AI Logic" src="https://img.shields.io/badge/Firebase_AI_Logic-hybrid_inference-FFCA28?style=flat-square&logo=firebase&logoColor=black"></a>
  <img alt="Gemini Nano" src="https://img.shields.io/badge/Gemini_Nano-on_device-2730C9?style=flat-square&logo=googlechrome&logoColor=white">
  <img alt="Gemini" src="https://img.shields.io/badge/Gemini-cloud-8B5CF6?style=flat-square&logo=googlegemini&logoColor=white">
  <img alt="App Check" src="https://img.shields.io/badge/App_Check-enforced-0B7D88?style=flat-square&logo=firebase&logoColor=white">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178C6?style=flat-square&logo=typescript&logoColor=white">
  <img alt="Tests" src="https://img.shields.io/badge/tests-59_passing-0B7D88?style=flat-square&logo=vitest&logoColor=white">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-Apache_2.0-15124D?style=flat-square"></a>
</p>

<p align="center">
  <a href="#how-it-works">How it works</a> ·
  <a href="#hybrid-routing">Hybrid routing</a> ·
  <a href="#try-it-in-two-minutes">Try it</a> ·
  <a href="#full-setup">Full setup</a> ·
  <a href="#verify-the-privacy-claim-yourself">Verify it yourself</a> ·
  <a href="#project-structure">Structure</a>
</p>

<p align="center"><sub>Built for <b>#BuildHybridAI 2026</b> · Web (Chrome) · <a href="https://github.com/nishankkhadpe7-afk/Veil">github.com/nishankkhadpe7-afk/Veil</a></sub></p>

---

<p align="center">
  <img src="docs/hero-light.png" alt="Veil landing page in light mode" width="49%" />
  <img src="docs/hero-dark.png" alt="Veil landing page in dark mode" width="49%" />
</p>

## The problem

Every day people paste bank statements, offer letters, medical notes and legal notices into AI chatbots. Every name, PAN, account number and salary goes to a server. On-device models keep data private, but they're too small for real reasoning. Today you pick one: **privacy** or a **good answer**.

Veil refuses that trade. Each model does the job the other can't.

## How it works

Veil looks like a desk: **your copy** of the document is a sheet of paper, and **what Gemini sees** is the inside of a security envelope. Only what shows through the envelope's window leaves your device.

```mermaid
flowchart LR
  subgraph DEVICE["Your device (browser tab, memory only)"]
    A[Document or photo] --> B["Black out<br/>Gemini Nano + pattern rules"]
    B --> C["You check<br/>keep or mask each detail"]
    F["Restore<br/>tokens → real values"]
  end
  subgraph CLOUD["Gemini (cloud)"]
    D["Reason on placeholders<br/>⟦PERSON_1⟧ ⟦AMOUNT_1⟧"]
  end
  C -- "only ⟦TOKENS⟧ cross" --> D
  D -- "answer with ⟦TOKENS⟧" --> F
  F --> G[Answer with real details,<br/>highlighted on your device]
```

| Step | What happens | Where it runs |
|---|---|---|
| **1. Add** | Paste text, load a made-up sample, or drop a photo (JPEG/PNG) | On device |
| **2. Black out** | Gemini Nano returns structured JSON of private entities. Pattern rules catch names after greetings and labels (`Dear`, `Patient:`, `Recruiter:`…), PAN, Aadhaar-like IDs, UPI IDs, IFSC, cards (Luhn-checked), phones, emails and amounts | On device |
| **3. Check** | Every detail is a black bar. Click one to send it as written, or select text to hide more. If the scan was partial or pattern-only, Veil asks for your approval | You |
| **4. Ask** | Only the masked text goes to Gemini: explain it, draft a reply, or find risks | Cloud, with automatic fallback to Nano |
| **5. Restore** | Placeholders in the answer are swapped back for the real values and highlighted in yellow | On device |

### A real run

<p align="center">
  <img src="docs/run-light.png" alt="A real run: the offer letter is blacked out, Gemini sees only tokens, and the answer comes back with the salary and PAN restored on the device" width="92%" />
</p>

<sub>The "offer letter" sample on a Dell laptop in Chrome. Gemini Nano found four details on the device, the envelope shows <b>0</b> hidden details in the outgoing message, and the answer came back with <code>₹8,40,000</code> and the PAN restored locally. In this run the cloud was unreachable, so the SDK fell back to Gemini Nano on its own, and the app says so. With the cloud reachable, the same request answers through Gemini in about 3 seconds.</sub>

## Hybrid routing

Veil uses Firebase AI Logic's hybrid inference on purpose: each step uses the mode that fits its privacy needs, and every step shows **where it ran** (`inferenceSource`) in the interface and in the ledger.

| Step | Inference mode | Why |
|---|---|---|
| Find private details (JSON schema) | `ONLY_ON_DEVICE` | Raw text must never leave the device |
| Read a photo of a document | `ONLY_ON_DEVICE` | The image never leaves the device; only masked text continues |
| Answer on masked text | `PREFER_IN_CLOUD` | Best quality from Gemini. If the cloud is unreachable, the SDK falls back to Nano; the input is already masked either way |
| Answer while **Stay offline** is on | `ONLY_ON_DEVICE` | Works on raw text, so it is forced to stay local |

Cloud calls are protected by **Firebase App Check** with a reCAPTCHA Enterprise (Fraud Defense) key, enforced for Firebase AI Logic.

## What makes it different

- **Nano as a privacy firewall, not just an offline mode.** The small model's job is to guard; the big model's job is to think.
- **Proof, not promises.** The envelope window shows the exact outgoing text, and a counter checks it for every hidden value before sending. If one is found, sending is blocked.
- **Works with any AI.** *Use with another AI chat* copies the masked prompt for ChatGPT, Claude or Gemini; paste the reply back and Veil restores your details locally.
- **Honest when it's unsure.** If Gemini Nano is unavailable or a scan is partial, Veil says so and asks before anything is sent.
- **Injection-safe by design.** The "trick document" sample hides an instruction to reveal the customer's name. The cloud model can't leak a name it never received.
- **Disclosure ledger.** Every step, where it ran, how long it took, and what was sent, downloadable as JSON (without the real values).

## Privacy guarantees

| Guarantee | How it's enforced |
|---|---|
| Real values stay in memory | The token map lives only in the tab: no `localStorage`, no database, no logging. Reloading clears it |
| Nothing hidden is sent | Before every cloud call or clipboard export, the exact payload is checked against every hidden value |
| Photos stay local | Images are read by Gemini Nano; a test asserts the cloud call never receives image data |
| No silent downgrade | Pattern-only or partial scans need explicit approval before sending or copying |
| Safe rendering | Answers are rendered as text elements, never as raw HTML |

> **What the "0" means.** The envelope counts the details Veil is currently hiding. Details you chose to keep, and anything a detector missed, can still be in the message. That's why Veil shows you the exact text before it goes.

## Try it in two minutes

No Firebase account needed. Demo mode runs the pattern scanner and the full review flow locally; it just can't send.

```bash
git clone https://github.com/nishankkhadpe7-afk/Veil.git
cd Veil
npm install
npm run dev
```

Open the URL Vite prints, pick **A bank SMS**, and click **Black out private details**. Compare **Your copy** with **What Gemini sees**, then click a black bar to keep one detail and watch the outgoing text change.

## Full setup

**Requirements:** Node 20+, desktop Chrome 139+, and a Firebase project.

### 1. Firebase project
1. Create a project in the [Firebase console](https://console.firebase.google.com/) and add a **Web app**. Copy `apiKey`, `authDomain`, `projectId` and `appId` from its config.
2. **AI services → AI Logic → Get started → Gemini Developer API** (no billing needed).
3. **Security → App Check → Apps → Register → Fraud Defense (reCAPTCHA Enterprise).** Create a Website key in Google Cloud with the domains `localhost`, `<project-id>.web.app` and `<project-id>.firebaseapp.com`. Then enforce App Check for Firebase AI Logic.

### 2. Environment
Copy `.env.example` to `.env` (or `.env.local`) and fill it in:

```env
VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_APP_ID=
VITE_RECAPTCHA_KEY=          # reCAPTCHA Enterprise site key (starts with 6L)
VITE_CLOUD_MODEL=gemini-3.5-flash-lite
```

These are public web identifiers, not secrets. Never put service-account keys or private API secrets in `VITE_` variables.

### 3. App Check debug token (local development only)
In **App Check → Apps → ⋮ → Manage debug tokens**, generate a token, then put it in **`.env.development.local`**:

```env
VITE_APPCHECK_DEBUG_TOKEN=your-generated-token
```

Vite loads that file only for `npm run dev`, so the token never ends up in a production build. Every `.env*` file except `.env.example` is gitignored.

### 4. Gemini Nano in Chrome
1. Enable `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` and restart Chrome.
2. Check `chrome://on-device-internals` to confirm the model is available.
3. In Veil's header, click **Turn on Gemini Nano** and wait for the warm-up to finish. The first download takes a few minutes.

## Verify the privacy claim yourself

1. Open the app with `?debug=1`. In **Diagnostics**, click **Check App Check** (should say `ok`) and **Test cloud** (should say `Success · in_cloud`).
2. Load **An offer letter** and click **Black out private details**.
3. Open DevTools → **Network**, then click **Send to Gemini**.
4. Open the request to the Firebase AI endpoint. You'll find `⟦PERSON_1⟧`, `⟦AMOUNT_1⟧` and `⟦ID_NUMBER_1⟧`, but not the name, the salary or the PAN.
5. The answer on your side shows the real values, highlighted. Your browser put them back. The **Disclosure ledger** records where each step ran.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm test` | Run the test suite (Vitest, 59 tests, mocked inference) |
| `npm run typecheck` | TypeScript, strict mode |
| `npm run build` | Typecheck and build the production bundle into `dist/` |
| `firebase deploy --only hosting` | Deploy `dist/` to Firebase Hosting |

The tests use only fictional documents and cover detection, masking, restoration, consent gates, request checks, fallback routing, safe answer rendering and error messages that never leak secrets.

## Project structure

```
src/
├─ App.tsx                 state and flow for the whole workspace
├─ components/
│  ├─ Panels.tsx           header, theme toggle, hero demo, word stepper, ledger
│  ├─ InputPanel.tsx       "Your copy" sheet and the "What Gemini sees" envelope
│  ├─ Dock.tsx             bottom drawer: ledger, use with another AI, diagnostics
│  ├─ ExternalAI.tsx       copy the masked prompt, paste the reply back
│  └─ Diagnostics.tsx      dev-only ?debug=1 panel (App Check, cloud test, timings)
├─ lib/
│  ├─ firebase.ts          Firebase app, App Check, device sessions and cloud routing
│  └─ capability.ts        Chrome built-in model availability
├─ pipeline/
│  ├─ regex.ts             deterministic detectors (names, PAN, UPI, IFSC, Luhn cards…)
│  ├─ nano.ts              on-device entity detection with a JSON schema
│  ├─ image.ts             on-device photo reading
│  ├─ merge.ts             combine overlapping detections
│  ├─ redact.ts            values → ⟦TOKENS⟧, memory-only vault
│  ├─ request.ts           builds the payload and measures leaks
│  ├─ rehydrate.ts         ⟦TOKENS⟧ → values, flags unknown or missing ones
│  ├─ external.ts          clipboard export with consent checks
│  ├─ run.ts               orchestrates scan → send → restore
│  └─ tasks.ts             task prompts and the system instruction
├─ fonts/                  Bricolage Grotesque, Source Serif 4, JetBrains Mono (self-hosted)
└─ styles.css              one token system for the light and dark themes
tests/                     regression tests with fictional inputs
firebase.json              Hosting directory, security headers (CSP) and routing
```

## Design

- **The security envelope.** The blue crosshatch printed inside bank envelopes exists so no one can read the letter through the paper. That's the brand.
- **True black redaction, highlighter restoration.** Details go out as black bars and come back in yellow.
- **Type does the talking.** Bricolage Grotesque for the interface, Source Serif 4 so documents read like letters, mono only for tokens.
- **Light and dark** share one token system, follow the system setting, and remember your choice.
- Keyboard focus is visible everywhere, reduced motion is respected, and the layout works on mobile.

## Roadmap

- **Private local compute.** Gemini plans the maths over tokens and Veil computes the result on the device ("What share of my salary is rent?").
- **Intent-aware minimum disclosure.** Gemini Nano decides which details a task actually needs.
- **Shields.** Ready-made modes for finance, health, legal and careers.
- **Contextual identity risk.** Warn when harmless details combine into something that identifies you.
- **Veil Core SDK** and a browser extension that guards any chatbot's text box.

## License

[Apache 2.0](LICENSE). All sample documents are fictional.
