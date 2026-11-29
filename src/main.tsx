import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
try {
  const saved = localStorage.getItem("veil-theme");
  if (saved === "dark" || saved === "light") document.documentElement.dataset.theme = saved;
} catch {
  /* no stored choice: follow the system */
}
createRoot(document.getElementById("root")!).render(<App />);
