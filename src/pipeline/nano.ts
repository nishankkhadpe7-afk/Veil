import {nameCue, regexDetect,type Span} from "./regex";
import {merge} from "./merge";
export const kinds = [
  "PERSON",
  "ORG",
  "ADDRESS",
  "DATE_OF_BIRTH",
  "ID_NUMBER",
  "ACCOUNT",
  "AMOUNT",
  "MEDICAL",
  "CREDENTIAL",
  "OTHER",
];
export const schema = {
  type: "object",
  required: ["entities"],
  properties: {
    text: { type: "string" },
    entities: {
      type: "array",
      items: {
        type: "object",
        required: ["text", "type"],
        properties: {
          text: { type: "string" },
          type: { type: "string", enum: kinds },
        },
      },
    },
  },
};
export type Reply = { text: string; source: string };
export const textSchema={...schema,properties:{entities:schema.properties.entities},additionalProperties:false};
export function entitySpans(text: string, entities: unknown[]): Span[] {
  const spans: Span[] = [];
  for (const item of entities) {
    if (
      !item ||
      typeof item !== "object" ||
      !("text" in item) ||
      !("type" in item)
    )
      continue;
    if (
      typeof item.text !== "string" ||
      !item.text.trim() ||
      typeof item.type !== "string" ||
      !kinds.includes(item.type)
    )
      continue;
    // Match against the original text so offsets include its original whitespace.
    const literal = item.text
      .trim()
      .split(/\s+/)
      .map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    for (const match of text.matchAll(
      new RegExp(literal.join("\\s+"), "giu"),
    )) {
      spans.push({
        start: match.index!,
        end: match.index! + match[0].length,
        type: item.type,
      });
    }
  }
  return spans;
}

export async function nanoDetect(
  text: string,
  infer: (prompt: string) => Promise<Reply>,
  record: (source: string, ms: number, ok: boolean) => void,
  flagAmbiguous: () => void = () => {},
) {
  const spans: Span[] = [];
  for (let start = 0; start < text.length; start += 1800) {
    const chunk = text.slice(start, start + 2000);
    const time = performance.now();
    let source = "unreported",
      ok = false;
    try {
      let remaining=chunk;
      for(const s of merge(regexDetect(chunk)).reverse()){
        if(s.type!=="PERSON")remaining=remaining.slice(0,s.start)+" [masked] "+remaining.slice(s.end);
      }
      const response = await infer("List every person's name and other private entities verbatim. Ignore [masked]. Entities only.\n"+remaining);
      source = response.source;
      const parsed = JSON.parse(response.text);
      if (!Array.isArray(parsed?.entities)) throw Error("Invalid response");
      if(nameCue.test(chunk) && !entitySpans(chunk,parsed.entities).some(s=>s.type==="PERSON")){
        const retry=await infer("List only people's names, verbatim, as PERSON entities.\n"+remaining);
        const names=JSON.parse(retry.text);
        if(!Array.isArray(names?.entities))throw Error("Invalid name response");
        parsed.entities.push(...names.entities);
      }
      for (const entity of parsed.entities) {
        const matches = entitySpans(chunk, [entity]);
        if (!matches.length) flagAmbiguous();
        for (const span of matches) {
          spans.push({
            ...span,
            start: start + span.start,
            end: start + span.end,
          });
        }
      }
      ok = true;
    } catch {
      /* Keep other chunks and deterministic matches. */
    }
    record(source, performance.now() - time, ok);
    if (start + 2000 >= text.length) break;
  }
  return spans;
}
