import { authorizeRequest, type prepareRequest } from "./request";
export async function exportPrompt(
  request: ReturnType<typeof prepareRequest>,
  reduced: boolean,
  confirmed: boolean,
  write?: (text: string) => Promise<void>,
) {
  authorizeRequest(request, reduced, confirmed);
  const text = request.systemInstruction + "\n\n" + request.prompt;
  if (write)
    try {
      await write(text);
      return { copied: true, text };
    } catch {
      /* Manual copy uses the same approved text. */
    }
  return { copied: false, text };
}
