import { readImageOnDevice } from "../lib/firebase";
import { entitySpans } from "./nano";
import { merge } from "./merge";
import { regexDetect } from "./regex";

export async function nanoReadImage(file: File) {
  if (!["image/jpeg", "image/png"].includes(file.type))
    throw Error("Choose a JPEG or PNG image.");
  const start = performance.now();
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  const response = await readImageOnDevice(file.type, btoa(binary));
  let parsed;
  try {
    parsed = JSON.parse(response.text);
  } catch {
    throw Error("Image transcription failed. Try a clearer image.");
  }
  if (
    typeof parsed?.text !== "string" ||
    !parsed.text.trim() ||
    !Array.isArray(parsed.entities)
  ) {
    throw Error("The device could not read this image. Try a clearer image.");
  }
  const raw: string = parsed.text;
  const spans = merge([
    ...regexDetect(raw),
    ...entitySpans(raw, parsed.entities),
  ]);
  const steps = [
    {
      name: "Read image on device",
      inferenceSource: response.source,
      ms: Math.round(performance.now() - start),
      ok: true,
    },
  ];
  return {
    raw,
    review: {
      spans,
      steps,
      reduced: false,
      completed: 1,
      total: 1,
      ambiguous: true,
    },
  };
}
