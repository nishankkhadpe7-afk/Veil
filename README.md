# Veil

![Veil](docs/banner.png)

Veil lets you ask Gemini about a document while controlling which details it receives. Your browser replaces selected names, amounts and IDs with placeholders such as `⟦AMOUNT_1⟧`. You can inspect the outgoing message before sharing it. When Gemini uses those placeholders in its reply, Veil restores the original values on your device.

![The Veil workspace showing an offer letter, the masked message and the restored reply](docs/run-light.png)

## Try it on Windows

From the project directory in PowerShell, with a recent Node.js LTS installation:

```powershell
npm install
npm run dev
```

Open the localhost URL printed by Vite. Pick **A bank SMS**, then **Black out private details**. In demo mode the pattern scanner works without Firebase credentials. Inspect the UPI ID and amount in **Your copy**, then compare them with the placeholders under **What Gemini sees**. Use the review controls to try keeping one detail and watch the outgoing text change.

## Choose an answer route

<p>
  <img src="docs/hero-light.png" width="49%" alt="Veil landing page in light mode">
  <img src="docs/hero-dark.png" width="49%" alt="Veil landing page in dark mode">
</p>

| Action | What receives the document | What to check |
|---|---|---|
| Scan text or read a JPEG/PNG | Local pattern rules and, when enabled, Gemini Nano on the device | Check names and any details missed by the scan. Photo reading requires Nano. |
| Send to Gemini | Firebase AI Logic receives the reviewed prompt and system instruction. The SDK can fall back to Nano. | Inspect the envelope first, then the source badge on the reply. |
| Settings → Stay offline | Nano processes the original text locally. | Enable Nano before going offline. The ledger should show no outgoing prompt. |
| Use with another AI chat | You copy the reviewed prompt to the chatbot you choose. | Keep the tab open and paste the answer back. Missing or changed placeholders are flagged. |

The token map lives in tab memory. Reloading clears it. A zero in the envelope means the outgoing request contains none of the **currently masked values**. Kept values and details missed by detection can still be present. A partial or pattern-only scan requires approval before cloud send or clipboard export.

## Enable Firebase and Gemini Nano

1. Register a Firebase web app. In **AI Logic**, complete setup for the Gemini Developer API. In **App Check**, register the app with a reCAPTCHA Enterprise website key that allows your development and Hosting domains.
2. For a new checkout, run `Copy-Item .env.example .env.local`. Fill in the Firebase web configuration, reCAPTCHA site key and a cloud model available to your project. Vite exposes `VITE_` variables to the browser. Keep private API secrets and service-account credentials out of them.
3. Restart Vite. For localhost development, register the SDK-generated debug token under **App Check → Manage debug tokens**. Keep the token private.
4. Open desktop Chrome on a Nano-capable machine. Check `chrome://on-device-internals` for model availability. Open the Nano control in Veil's header, select **Turn on Gemini Nano**, and wait for warm-up to finish.

## Verify a live run

Open the development URL with `/?debug=1`. In **Diagnostics**, click **Check App Check** and **Test cloud**. The cloud test sends only “Reply with OK”. A successful probe confirms that request worked. When the SDK falls back during a document request, its original exception may be unavailable.

Load **An offer letter** and scan it twice in the same tab. Record the session-create time, first-prompt time and both scan times. Then send the reviewed sample. In DevTools → Network, inspect the generation request for the placeholders and search for the fictional salary or PAN. Compare the source badge and the reply with the **Disclosure ledger**.

| Demo laptop evidence | Status |
|---|---|
| Original offer-letter run | Nano found four entities. Local restoration worked. The answer fell back to Nano. |
| Original scan time | About 135 seconds. |
| After the text-session and warm-up changes | Repeat-scan latency and a successful cloud answer still need a live measurement. |

## Build and deploy

```powershell
npm test
npm run build
npm run preview
```

The tests use mocked inference. They cover masking, restoration, consent, request checks, fallback routing and safe error messages. The build checks TypeScript and writes the app to `dist/`.

For Hosting, configure the production web app and allowed reCAPTCHA domain **before building**. With the Firebase CLI installed, run `firebase login`, confirm your project with `firebase projects:list`, then run `firebase deploy --only hosting --project YOUR_PROJECT_ID`. Verify App Check, CSP and the cloud reply on the printed Hosting URL. The diagnostics panel is development-only.

## Where to look in the code

| Path | Responsibility |
|---|---|
| `src/App.tsx` and `src/components/` | Document review, envelope, reply, settings and disclosure ledger |
| `src/pipeline/` | Detection, token assignment, outgoing request checks and restoration |
| `src/lib/firebase.ts` | Device sessions, cloud routing, App Check and the cloud probe |
| `tests/` | Regression tests using fictional inputs |
| `firebase.json` | Hosting directory, response headers and routing |

## Roadmap

Planned work includes extracting the framework-independent Veil Core, computing with masked amounts locally, and adding task-specific disclosure presets for finance, health, legal and career documents.

Built for **#BuildHybridAI 2026** with Firebase AI Logic, React, TypeScript and Vite. All bundled document samples are fictional.

[Apache 2.0 license](LICENSE)
