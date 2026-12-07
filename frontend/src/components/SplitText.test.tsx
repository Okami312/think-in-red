import { act, render, screen, waitFor } from "@testing-library/react"
import SplitText from "@/components/SplitText"
import { SectionHeading } from "@/components/home/reveal-text"
import { mockMatchMedia } from "@/test/utils"

/**
 * SplitText is a third-party React Bits component (excluded from coverage).
 * These tests cover how this app uses it: hero letters on load, section
 * headings by word on scroll, masked, with the red accent colour.
 */
describe("SplitText as used by the app", () => {
  let mm: ReturnType<typeof mockMatchMedia>
  afterEach(() => mm?.restore())

  it("splits hero lines into letters and reveals them on load", async () => {
    mm = mockMatchMedia()
    const { container } = render(
      <SplitText text="Built for work." tag="span" splitType="chars" mask trigger="load" from={{ yPercent: 110 }} to={{ yPercent: 0 }} />,
    )
    const el = container.firstElementChild as HTMLElement
    expect(el.tagName).toBe("SPAN")
    // The full sentence is still the element's text…
    expect(el).toHaveTextContent("Built for work.")
    // …but it's now split into one piece per letter (spaces excluded), and becomes visible.
    await waitFor(() => expect(el.style.visibility).not.toBe("hidden"))
    const letters = [...el.querySelectorAll("*")].filter((n) => n.children.length === 0 && n.textContent!.trim().length === 1)
    expect(letters.length).toBe("Builtforwork.".length)
  })

  it("renders a section heading as an h2 split into words", async () => {
    mm = mockMatchMedia()
    render(<SectionHeading index="01" eyebrow="Categories" title="Six ways in." />)
    const heading = screen.getByRole("heading", { level: 2 })
    expect(heading).toHaveTextContent("Six ways in.")
    expect(screen.getByText("01 — Categories")).toBeInTheDocument()
  })

  describe("revealing on scroll ('view')", () => {
    type Entry = Partial<IntersectionObserverEntry>
    let report: (entry: Entry) => void
    let options: IntersectionObserverInit | undefined
    const disconnect = jest.fn()
    const original = globalThis.IntersectionObserver
    beforeEach(() => {
      disconnect.mockClear()
      options = undefined
      globalThis.IntersectionObserver = class {
        constructor(cb: IntersectionObserverCallback, init?: IntersectionObserverInit) {
          options = init
          report = (entry) => cb([entry as IntersectionObserverEntry], this as unknown as IntersectionObserver)
        }
        observe() {}
        disconnect = disconnect
        unobserve() {}
        takeRecords() {
          return []
        }
      } as unknown as typeof IntersectionObserver
    })
    afterEach(() => {
      globalThis.IntersectionObserver = original
    })

    const words = (el: HTMLElement) =>
      [...el.querySelectorAll<HTMLElement>(".split-word")].filter((n) => n.textContent!.trim())
    const moved = (el: HTMLElement) => words(el).some((w) => w.style.transform && !/translate\(0%?, 0%?\)|none/.test(w.style.transform))

    it("waits for the IntersectionObserver (no ScrollTrigger measuring on mount), then plays", async () => {
      mm = mockMatchMedia()
      const { container } = render(
        <SplitText text="Seven ways in." splitType="words" trigger="view" rootMargin="-60px" from={{ yPercent: 110 }} to={{ yPercent: 0 }} />,
      )
      const el = container.firstElementChild as HTMLElement
      // Not even split (splitting measures text) until it's within a screen of the viewport…
      expect(options).toMatchObject({ rootMargin: "0px 0px 100% 0px" })
      expect(el.style.visibility).toBe("hidden")
      expect(words(el)).toHaveLength(0)
      act(() => report({ isIntersecting: true }))
      disconnect.mockClear()
      await waitFor(() => expect(el.style.visibility).not.toBe("hidden"))
      expect(options).toMatchObject({ rootMargin: "0px 0px -60px 0px", threshold: 0.1 })
      // Held hidden below the fold…
      report({ isIntersecting: false, boundingClientRect: { bottom: 2000 } as DOMRect })
      expect(disconnect).not.toHaveBeenCalled()
      expect(moved(el)).toBe(true)
      // …until it scrolls into view; then the observer is done.
      act(() => report({ isIntersecting: true }))
      expect(disconnect).toHaveBeenCalled()
    })

    it("plays straight away when the page opens already scrolled past it", async () => {
      mm = mockMatchMedia()
      render(<SplitText text="Seven ways in." splitType="words" trigger="view" from={{ yPercent: 110 }} to={{ yPercent: 0 }} />)
      await waitFor(() => expect(options).toBeDefined())
      // Scrolled past counts as near (it splits) and as in view (it plays).
      act(() => report({ isIntersecting: false, boundingClientRect: { bottom: -50 } as DOMRect }))
      await waitFor(() => expect(options?.rootMargin).not.toBe("0px 0px 100% 0px"))
      disconnect.mockClear()
      act(() => report({ isIntersecting: false, boundingClientRect: { bottom: -50 } as DOMRect }))
      expect(disconnect).toHaveBeenCalled()
    })
  })

  it("shows text at once for reduced motion, and reports it's done", () => {
    mm = mockMatchMedia({ "(prefers-reduced-motion: reduce)": true })
    const onDone = jest.fn()
    const { container } = render(
      <SplitText text="Finished in red." trigger="load" accentColor="#e0281f" onLetterAnimationComplete={onDone} />,
    )
    expect((container.firstElementChild as HTMLElement).style.visibility).not.toBe("hidden")
    expect(onDone).toHaveBeenCalledTimes(1)
  })

  it("stays hidden until web fonts load, so letters are measured with the right font", async () => {
    mm = mockMatchMedia({ "(prefers-reduced-motion: reduce)": true })
    let fontsReady!: () => void
    Object.defineProperty(document, "fonts", {
      configurable: true,
      value: { status: "loading", ready: new Promise<void>((r) => (fontsReady = r)) },
    })
    const { container } = render(<SplitText text="Six ways in." trigger="view" />)
    const el = container.firstElementChild as HTMLElement
    expect(el.style.visibility).toBe("hidden")

    Object.defineProperty(document, "fonts", { configurable: true, value: { status: "loaded", ready: Promise.resolve() } })
    await act(async () => fontsReady())
    expect(el.style.visibility).not.toBe("hidden")
    // @ts-expect-error -- remove the test stub
    delete document.fonts
  })
})
