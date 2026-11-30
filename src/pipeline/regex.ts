import type { Span } from "../veil-core/types";
export type { Span } from "../veil-core/types";

function luhn(value: string) {
  const digits = value.replace(/\D/g, "");
  let sum = 0;
  [...digits].reverse().forEach((char, i) => {
    const n = Number(char) * (i % 2 ? 2 : 1);
    sum += n > 9 ? n - 9 : n;
  });
  return !/^(\d)\1+$/.test(digits) && sum % 10 === 0;
}

const rules: [string, RegExp, ((value: string) => boolean)?][] = [
  [
    "UPI",
    /(?<![\w.+%-])[\w.-]+@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi)\b(?![\w-]|\.[\w-])/gi,
  ],
  [
    "TXN_REF",
    /(?<=\b(?:txn|transaction|upi)\s+(?:ref(?:erence)?|id)[:#]?\s*)[a-z0-9-]{6,32}\b/gi,
  ],
  ["DATE", /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})\b/g],
  ["EMAIL", /[\w.+%-]+@[\w.-]+\.[a-z]{2,}/gi],
  [
    "CREDENTIAL",
    /https?:\/\/[^\s<>]+[?&#](?:token|key|signature|access_token|api_key)=[^\s<>]+/gi,
  ],
  ["CREDENTIAL", /\b(?:sk-[\w-]{8,}|AIza[\w-]{12,}|ghp_[A-Za-z0-9]{10,})/g],
  ["CARD", /(?<!\d)\d(?:[ -]?\d){12,18}(?!\d)/g, luhn],
  ["ID_NUMBER", /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g],
  ["ID_NUMBER", /\b[A-Z]{5}\d{4}[A-Z]\b/gi],
  ["ACCOUNT", /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi],
  [
    "PHONE",
    /(?<![\w\d])(?:\+?91[ -]?)?[6-9]\d{4}[ -]?\d{5}\b|(?<!\w)(?:\+1[ -]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}\b/g,
  ],
  [
    "IP",
    /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
    (v) => v.split(".").every((n) => +n < 256),
  ],
  ["AMOUNT", /[₹$]\s*\d[\d,]*(?:\.\d+)?/g],
];

export const nameCue = /\b(?:(?:Dear|Hi|Hello|Mr|Mrs|Ms|Dr)\b\.?[, \t]+|(?:Patient|Customer|Name|Account holder|Recruiter|Employee)[ \t]*:[ \t]*)/i;
function labelledNames(text:string):Span[] {
  const names=new Set<string>();
  for(const cue of text.matchAll(new RegExp(nameCue.source,"gi"))){
    const tail=text.slice(cue.index!+cue[0].length);
    const value=/^(?:\p{Lu}[\p{L}\p{M}’'-]*)(?:[ \t]+\p{Lu}[\p{L}\p{M}’'-]*){0,2}/u.exec(tail)?.[0];
    if(value && !/^(?:Sir|Madam|Team|Team Members|Customer|Patient|Hiring Manager|All|Recruiter)$/i.test(value))names.add(value);
  }
  const spans:Span[]=[];
  for(const name of names){
    const literal=name.replace(/[ \t]+/g,"[ \\t]+");
    for(const m of text.matchAll(new RegExp("(?<![\\p{L}\\p{M}])"+literal+"(?![\\p{L}\\p{M}])","giu"))){
      spans.push({start:m.index!,end:m.index!+m[0].length,type:"PERSON"});
    }
  }
  return spans;
}
export function regexDetect(text: string): Span[] {
  return labelledNames(text).concat(rules.flatMap(([type, pattern, valid]) =>
    [...text.matchAll(pattern)]
      .filter((m) => !valid || valid(m[0]))
      .map((m) => ({ start: m.index!, end: m.index! + m[0].length, type })),
  ));
}
