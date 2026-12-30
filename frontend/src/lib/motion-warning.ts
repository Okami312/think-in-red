const REDUCED_MOTION_NOTICE = "You have Reduced Motion enabled on your device"

let installed = false

/**
 * Motion logs a development-only notice whenever the OS reduced-motion setting is on.
 * This app already honours that setting through CSS `motion-reduce:` / `prefers-reduced-motion`
 * rules and `useReducedMotion()`, so filter just this library notice and keep every other warning.
 */
export function silenceMotionReducedMotionWarning() {
  if (installed) return
  installed = true

  const warn = console.warn.bind(console)
  console.warn = (...args: Parameters<typeof console.warn>) => {
    if (typeof args[0] === "string" && args[0].includes(REDUCED_MOTION_NOTICE)) return
    warn(...args)
  }
}
