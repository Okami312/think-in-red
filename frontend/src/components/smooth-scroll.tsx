import type Lenis from "lenis"
import "lenis/dist/lenis.css"
import { useEffect, useRef } from "react"
import { useLocation } from "react-router"

/**
 * Smooth (inertial) page scrolling on desktop via Lenis.
 * - Off for prefers-reduced-motion and touch devices (native scrolling is better there).
 * - Leaves scrollable popups (dialogs, sheets, selects, menus) to native scrolling.
 * - Pauses while a modal locks the page.
 */
export function SmoothScroll() {
  const { pathname } = useLocation()

  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches
    const fine = matchMedia("(pointer: fine)").matches
    if (reduce || !fine) return

    // Loaded only here, so phones and reduced-motion visitors never download it.
    let cleanup: (() => void) | undefined
    let cancelled = false
    import("lenis").then(({ default: LenisClass }) => {
      if (cancelled) return
      const lenis = new LenisClass({
        autoRaf: true,
        lerp: 0.12,
        prevent: (node) =>
          !!node.closest?.('[role="dialog"], [role="listbox"], [role="menu"], [data-slot$="-content"]'),
      })
      window.__lenis = lenis

      // Radix modals set data-scroll-locked on <body>; stop smoothing while it's there.
      const sync = () => (document.body.hasAttribute("data-scroll-locked") ? lenis.stop() : lenis.start())
      const observer = new MutationObserver(sync)
      observer.observe(document.body, { attributes: true, attributeFilter: ["data-scroll-locked"] })

      cleanup = () => {
        observer.disconnect()
        lenis.destroy()
        window.__lenis = undefined
      }
    })

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [])

  // New page → start at the top (immediately, no smooth scroll-up). Skipped on
  // the first render: the page already opens at the top (or where the browser
  // restores it), and scrolling right after mount would force a layout.
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    if (window.__lenis) window.__lenis.scrollTo(0, { immediate: true })
    else window.scrollTo(0, 0)
  }, [pathname])

  return null
}

declare global {
  interface Window {
    __lenis?: Lenis
  }
}
