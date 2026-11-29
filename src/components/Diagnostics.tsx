import { useEffect, useState } from "react";
import { capability } from "../lib/capability";
import { modelNames, diagnosticState, checkAttestation,testCloud } from "../lib/firebase";
export function Diagnostics() {
  const [availability, setAvailability] = useState("checking");
  const [check, setCheck] = useState("unchecked");
  const [probe,setProbe]=useState("idle");
  const [, refresh] = useState(0);
  useEffect(() => {
    void capability().then(setAvailability);
    const timer = setInterval(() => refresh((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  return (
    <section className="panel">
      <h2>Developer diagnostics</h2>
      <p>Session create: {diagnosticState.sessionMs??"—"} ms · first prompt: {diagnosticState.firstPromptMs??"—"} ms</p>
      <p>Last cloud error: {diagnosticState.cloudError}</p>
      <p>Last image inference: {diagnosticState.source.image??"unreported"}</p>
      <button disabled={probe==="testing"} onClick={()=>{setProbe("testing");void testCloud().then(setProbe)}}>Test cloud</button> {probe}
      <p>
        LanguageModel availability: {availability} · Network:{" "}
        {navigator.onLine ? "online" : "offline"}
      </p>
      {modelNames.map((name) => (
        <p key={name}>
          {name} · initialization: {diagnosticState.init[name] ?? "idle"} · last
          inference: {diagnosticState.source[name] ?? "unreported"}
        </p>
      ))}
      <button onClick={() => void checkAttestation().then(setCheck)}>
        Check App Check
      </button>{" "}
      {check}
    </section>
  );
}
