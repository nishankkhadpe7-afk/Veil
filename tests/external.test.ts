import { it, expect, vi } from "vitest";
import { prepareRequest } from "../src/pipeline/request";
import { exportPrompt } from "../src/pipeline/external";
import { rehydrate } from "../src/pipeline/rehydrate";
const raw = "Hello Mira",
  span = { start: 6, end: 10, type: "PERSON" },
  request = prepareRequest(raw, [span], "Explain");
it("blocks clipboard and manual export before consent or on a measured leak", async () => {
  const write = vi.fn();
  await expect(exportPrompt(request, true, false, write)).rejects.toThrow(
    "Confirm",
  );
  await expect(exportPrompt(request, true, false)).rejects.toThrow("Confirm");
  await expect(
    exportPrompt(
      prepareRequest(raw + " Mira", [span], "Explain"),
      false,
      true,
      write,
    ),
  ).rejects.toThrow("blocked");
  expect(write).not.toHaveBeenCalled();
});
it("copies the same reviewed prompt in both modes and restores only exact tokens", async () => {
  const write = vi.fn(),
    copied = await exportPrompt(request, true, true, write);
  expect(copied.copied).toBe(true);
  expect(write).toHaveBeenCalledWith(copied.text);
  expect(copied.text).not.toContain("Mira");
  expect(
    await exportPrompt(request, true, true, async () => {
      throw Error();
    }),
  ).toEqual({ ...copied, copied: false });
  expect(rehydrate("Hi ⟦PERSON_1⟧", request.vault).text).toBe("Hi Mira");
  expect(rehydrate("Hi ⟦PERSON_2⟧", request.vault)).toMatchObject({
    missing: ["⟦PERSON_1⟧"],
    unmatched: ["⟦PERSON_2⟧"],
  });
});
