import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import "./index.css"
import App from "./App.tsx"
import { silenceMotionReducedMotionWarning } from "./lib/motion-warning"

if (import.meta.env.DEV) silenceMotionReducedMotionWarning()

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
