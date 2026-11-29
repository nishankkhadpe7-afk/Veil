import { initializeApp } from "firebase/app";
import {
  initializeAppCheck,
  getToken,
  ReCaptchaEnterpriseProvider,
} from "firebase/app-check";
import {
  getAI,
  GoogleAIBackend,
  getGenerativeModel,
  InferenceMode,
} from "firebase/ai";
import { schema,textSchema } from "../pipeline/nano";
import { policy } from "../pipeline/tasks";
import {describeCloudError} from "./cloudError";

const env = import.meta.env;
export const configured = Boolean(
  env.VITE_FIREBASE_API_KEY &&
  env.VITE_FIREBASE_PROJECT_ID &&
  env.VITE_FIREBASE_APP_ID &&
  env.VITE_RECAPTCHA_KEY,
);
function setup() {
  if (!configured)
    throw Error(
      "Configure Firebase and App Check in .env to enable inference.",
    );
  const app = initializeApp({
    apiKey: env.VITE_FIREBASE_API_KEY,
    appId: env.VITE_FIREBASE_APP_ID,
    projectId: env.VITE_FIREBASE_PROJECT_ID,
    authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  });
  // Dev only. A fixed token can live in .env.development.local, which `vite build` never loads.
  if (env.DEV) Object.assign(self, { FIREBASE_APPCHECK_DEBUG_TOKEN: env.VITE_APPCHECK_DEBUG_TOKEN || true });
  const appCheck = initializeAppCheck(app, {
    provider: new ReCaptchaEnterpriseProvider(env.VITE_RECAPTCHA_KEY),
    isTokenAutoRefreshEnabled: true,
  });
  const ai = getAI(app, { backend: new GoogleAIBackend() });
  const detector = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: { expectedInputs: [{ type: "text" }] },
      promptOptions: { responseConstraint: textSchema },
    },
  });
  const lite = getGenerativeModel(ai, {
    mode: InferenceMode.ONLY_ON_DEVICE,
  });
  const cloud = getGenerativeModel(ai, {
    mode: InferenceMode.PREFER_IN_CLOUD,
    onDeviceParams: {
      createOptions: {
        initialPrompts: [
          { role: "system", content: [{ type: "text", value: policy }] },
        ],
      },
    },
    inCloudParams: {
      model: env.VITE_CLOUD_MODEL || "gemini-3.5-flash-lite",
      systemInstruction: policy,
    },
  });
  const image=getGenerativeModel(ai,{mode:InferenceMode.ONLY_ON_DEVICE,onDeviceParams:{createOptions:{expectedInputs:[{type:"text"},{type:"image"}]},promptOptions:{responseConstraint:schema}}});
  const probe=()=>getGenerativeModel(ai,{mode:InferenceMode.ONLY_IN_CLOUD,inCloudParams:{model:env.VITE_CLOUD_MODEL || "gemini-3.5-flash-lite"}});
  return { detector, lite, cloud, appCheck,image,probe };
}
let models: ReturnType<typeof setup> | undefined;
function getModels() {
  return (models ??= setup());
}
export const modelNames = ["detector", "lite", "cloud"] as const;
type Model = (typeof modelNames)[number];
export const diagnosticState = {
  initMs:null as number|null,
  cloudError:"None observed", sessionMs:null as number|null, firstPromptMs:null as number|null,
  init: {} as Partial<Record<Model, string>>,
  source: {} as Partial<Record<Model|"image", string>>,
};
export async function checkAttestation() {
  try {
    await getToken(getModels().appCheck);
    return "ok";
  } catch (e) {
    const err = e as { code?: string; message?: string };
    const status = /\b(4\d\d|5\d\d)\b/.exec(err.message ?? "")?.[1];
    const hint = status === "403" ? " · debug token not registered" : status === "400" ? " · check the site key / debug token" : "";
    return "error · " + (err.code ?? "unknown") + (status ? " " + status : "") + hint;
  }
}
export async function testCloud(){
  try {const {response}=await getModels().probe().generateContent("Reply with OK");return "Success · "+String(response.inferenceSource??"unreported");}
  catch(e){return diagnosticState.cloudError=describeCloudError(e);}
}
type LocalSession={clone?:()=>Promise<LocalSession>;prompt:(text:string,options:{responseConstraint:typeof textSchema})=>Promise<string>;destroy:()=>void};
let base:LocalSession|undefined;
let ready:ReturnType<typeof activate>|undefined;
export function enable(progress:(fraction:number)=>void,warming=()=>{}){
  return ready??=activate(progress,warming).catch(e=>{base?.destroy();base=undefined;ready=undefined;throw e;});
}
async function activate(progress: (fraction: number) => void,warming:()=>void) {
  const models = getModels();
  const initializationStart=performance.now();
  const results = await Promise.allSettled(
    modelNames.map(async (name) => {
      diagnosticState.init[name] = "initializing";
      try {
        await models[name].initializeDeviceModel(
          name === "detector" ? progress : undefined,
        );
        diagnosticState.init[name] = "ok";
      } catch {
        diagnosticState.init[name] = "error";
        throw Error("Device model initialization failed.");
      }
    }),
  );
  diagnosticState.initMs=Math.round(performance.now()-initializationStart);
  if (results.some((r) => r.status === "rejected"))
    throw Error("Device model initialization failed.");
  warming();
  const api=(globalThis as typeof globalThis & {LanguageModel?:{create:(options:object)=>Promise<LocalSession>}}).LanguageModel;
  if(api){
    const start=performance.now();
    const session=await api.create({expectedInputs:[{type:"text"}]});
    diagnosticState.sessionMs=Math.round(performance.now()-start);
    if(session.clone)base=session;else session.destroy();
  }
  const start=performance.now();
  await infer("detector","Return an empty entities array.");
  diagnosticState.firstPromptMs=Math.round(performance.now()-start);
  return {init:{...diagnosticState.init},sessionMs:diagnosticState.sessionMs,firstPromptMs:diagnosticState.firstPromptMs,initMs:diagnosticState.initMs};
}
export async function infer(
  model: "detector" | "lite" | "cloud",
  prompt: string,
) {
  if(model==="detector" && base?.clone){
    const session=await base.clone();
    try {const text=await session.prompt(prompt,{responseConstraint:textSchema});diagnosticState.source.detector="on_device";return {text,source:"on_device"};}
    finally{session.destroy();}
  }
  const start=performance.now();
  const { response } = await getModels()[model].generateContent(prompt).catch((e:unknown)=>{
    if(model==="cloud") diagnosticState.cloudError=describeCloudError(e);
    throw e;
  });
  let cloudIssue:string|undefined;
  if(model==="cloud" && response.inferenceSource==="on_device"){
    // The SDK consumes the exception. Chrome may still expose the HTTP status.
    const requests=(performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter(entry=>entry.startTime>=start && entry.name.startsWith("https://firebasevertexai.googleapis.com/") && entry.name.includes(":generateContent"));
    const status=requests.length===1 ? requests[0].responseStatus : undefined;
    cloudIssue=status && status>=400 ? describeCloudError({status}):"Original cause unavailable. Use Test cloud in developer diagnostics.";
    diagnosticState.cloudError=cloudIssue;
  }
  diagnosticState.source[model] = String(
    response.inferenceSource ?? "unreported",
  );
  return {
    text: response.text(),
    ...(cloudIssue && {cloudIssue}),
    source: String(response.inferenceSource ?? "unreported"),
  };
}

export async function readImageOnDevice(mimeType: string, data: string) {
  await getModels().image.initializeDeviceModel();
  const { response } = await getModels().image.generateContent([
    "Transcribe all visible text exactly into text. Extract private entities from that transcription into entities.",
    { type: "inlineData", inlineData: { mimeType, data } },
  ]);
  diagnosticState.source.image = String(
    response.inferenceSource ?? "unreported",
  );
  return {
    text: response.text(),
    source: String(response.inferenceSource ?? "unreported"),
  };
}
