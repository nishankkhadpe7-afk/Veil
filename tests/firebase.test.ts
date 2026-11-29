import { expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  app: vi.fn(() => ({})),
  check: vi.fn(),
  token: vi.fn(),
  model: vi.fn(),
  generate: vi.fn(),
  initialize: vi.fn(),
}));
vi.mock("firebase/app", () => ({ initializeApp: mocks.app }));
vi.mock("firebase/app-check", () => ({
  initializeAppCheck: mocks.check,
  getToken: mocks.token,
  ReCaptchaEnterpriseProvider: class {},
}));
vi.mock("firebase/ai", () => ({
  getAI: () => ({}),
  GoogleAIBackend: class {},
  InferenceMode: { ONLY_ON_DEVICE: "device", PREFER_IN_CLOUD: "prefer-cloud" },
  getGenerativeModel: mocks.model,
}));
it("initializes App Check and binds both raw document operations to device-only models", async () => {
  for (const key of [
    "VITE_FIREBASE_API_KEY",
    "VITE_FIREBASE_PROJECT_ID",
    "VITE_FIREBASE_APP_ID",
    "VITE_RECAPTCHA_KEY",
  ])
    vi.stubEnv(key, "test");
  vi.stubGlobal("self", {});
  const child={prompt:vi.fn().mockResolvedValue('{"entities":[]}'),destroy:vi.fn()};
  const clone=vi.fn().mockResolvedValue(child),create=vi.fn().mockResolvedValue({clone,destroy:vi.fn()});
  vi.stubGlobal("LanguageModel",{create});
  mocks.model.mockReturnValue({
    initializeDeviceModel: mocks.initialize,
    generateContent: mocks.generate,
  });
  mocks.generate.mockResolvedValue({
    response: { text: () => "example answer", inferenceSource: "ON_DEVICE" },
  });
  const { enable, infer, diagnosticState, checkAttestation } =
    await import("../src/lib/firebase");
  expect(mocks.initialize).not.toHaveBeenCalled();
  const activation=await enable(() => {});
  expect(activation).toMatchObject({init:{detector:"ok",cloud:"ok",lite:"ok"},initMs:expect.any(Number),sessionMs:expect.any(Number),firstPromptMs:expect.any(Number)});
  await enable(()=>{});
  await infer("detector","fictional sample");
  expect(create).toHaveBeenCalledTimes(1);
  expect(clone).toHaveBeenCalledTimes(2);
  expect(child.destroy).toHaveBeenCalledTimes(2);
  expect(mocks.check).toHaveBeenCalledOnce();
  expect(mocks.model.mock.calls.map((call) => call[1].mode)).toEqual([
    "device",
    "device",
    "prefer-cloud",
    "device",
  ]);
  expect(
    mocks.model.mock.calls[0][1].onDeviceParams.promptOptions.responseConstraint
      .properties.entities.type,
  ).toBe("array");
  expect(mocks.initialize).toHaveBeenCalledTimes(3);
  expect(diagnosticState.init).toEqual({
    lite: "ok",
    detector: "ok",
    cloud: "ok",
  });
  mocks.token
    .mockResolvedValueOnce({ token: "test-private-token" })
    .mockRejectedValueOnce(Error("test-private-token"));
  expect(await checkAttestation()).toBe("ok");
  const failed = await checkAttestation();
  expect(failed).toMatch(/^error/);
  expect(failed).not.toContain("test-private-token");
  expect(await infer("lite", "fictional input")).toEqual({
    text: "example answer",
    source: "ON_DEVICE",
  });
  vi.unstubAllEnvs();
  expect(diagnosticState.source.lite).toBe("ON_DEVICE");
  expect(JSON.stringify(diagnosticState)).not.toContain("test-private-token");
  vi.unstubAllGlobals();
});
