export async function capability(): Promise<string> {
  const api = (
    globalThis as typeof globalThis & {
      LanguageModel?: { availability(options: {expectedInputs: {type: string}[]}): Promise<string> };
    }
  ).LanguageModel;
  try {
    return (await api?.availability({expectedInputs: [{type:"text"}, {type:"image"}]})) ?? "unavailable";
  } catch {
    return "unavailable";
  }
}
